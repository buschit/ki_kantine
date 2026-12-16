import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import axios from 'axios';
import matter from 'gray-matter';
import yaml from 'js-yaml';
import dotenv from 'dotenv';
import slugify from 'slugify';

// Load environment variables
dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DE_BLOG_DIR = path.join(__dirname, '../src/content/blog/de');
const EN_BLOG_DIR = path.join(__dirname, '../src/content/blog/en');
const MAPPING_FILE = path.join(__dirname, '../src/data/slug-mapping.json');

// OpenRouter configuration
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'mistralai/mistral-small-3.1-24b-instruct:free';

// Number of posts translated at the same time
const CONCURRENCY = 4;
// Text chunks longer than this are translated separately to stay within the model context
const MAX_CHUNK_CHARS = 6000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getExistingEpisodeNumbers(dir) {
  const files = fs.readdirSync(dir);
  return files.map(file => {
    try {
      const filePath = path.join(dir, file);
      const fileContent = fs.readFileSync(filePath, 'utf-8');
      const { data } = matter(fileContent);
      if (data.episode !== undefined && data.episode !== null) {
        return parseInt(data.episode, 10);
      }
      return null;
    } catch (error) {
      console.error(`Error reading episode number from ${file}:`, error);
      return null;
    }
  }).filter(Number.isInteger);
}

async function chat(messages) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await axios.post(
        OPENROUTER_API_URL,
        {
          model: OPENROUTER_MODEL,
          messages,
          temperature: 0.2
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
            'HTTP-Referer': 'https://ki-kantine.de',
            'X-Title': 'Ki Kantine'
          },
          timeout: 120000
        }
      );
      return response.data.choices[0].message.content;
    } catch (error) {
      lastError = error;
      const status = error.response?.status;
      const detail = error.response?.data?.error?.message || error.message;
      console.error(`OpenRouter request failed (attempt ${attempt}/3, status ${status ?? 'n/a'}): ${detail}`);
      // Retry on rate limits and server errors, stop on auth/client errors
      if (status && status >= 400 && status < 500 && status !== 429) {
        break;
      }
      await sleep(attempt * 2000);
    }
  }
  throw lastError;
}

function stripCodeFence(text) {
  const trimmed = text.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1] : trimmed;
}

function parseJsonTranslation(text) {
  const raw = stripCodeFence(text);
  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(raw.slice(start, end + 1));
    }
    throw new Error('Response is not valid JSON');
  }
}

async function translateContent(content) {
  if (content.length <= MAX_CHUNK_CHARS) {
    const reply = await chat([
      {
        role: 'system',
        content: 'You are a professional translator. Translate the following Markdown text from German to English. Keep Markdown formatting, links and line breaks. Do not add any explanations or additional text.'
      },
      { role: 'user', content }
    ]);
    return reply.trim();
  }

  // Split long content into chunks on paragraph boundaries
  const chunks = [];
  let current = '';
  for (const paragraph of content.split(/\n\n/)) {
    const candidate = current ? `${current}\n\n${paragraph}` : paragraph;
    if (candidate.length > MAX_CHUNK_CHARS && current) {
      chunks.push(current);
      current = paragraph;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);

  const translated = [];
  for (let i = 0; i < chunks.length; i++) {
    const reply = await chat([
      {
        role: 'system',
        content: `You are a professional translator. Translate the following Markdown text from German to English. Keep Markdown formatting, links and line breaks. This is part ${i + 1} of ${chunks.length}. Do not add any explanations or additional text.`
      },
      { role: 'user', content: chunks[i] }
    ]);
    translated.push(reply.trim());
  }
  return translated.join('\n\n');
}

async function translatePost(filename) {
  const deFilePath = path.join(DE_BLOG_DIR, filename);
  const fileContent = fs.readFileSync(deFilePath, 'utf-8');
  const { data, content } = matter(fileContent);

  const episodeNumber = data.episode;
  if (typeof episodeNumber !== 'number') {
    console.warn(`Skipping translation for ${filename} because episode number is not a number.`);
    return null;
  }

  const baseSlug = filename.match(/^\d+-(.+)\.md$/)?.[1]
    || slugify(data.title || '', { lower: true, strict: true, locale: 'en', remove: /[*+~.()'"!:@]/g });

  // Translate all metadata fields in one request
  const metaResult = parseJsonTranslation(await chat([
    {
      role: 'system',
      content: 'You are a professional translator. Translate the given German podcast texts to English. Reply with JSON only, using exactly these keys: title, excerpt, description, slug. "slug" is a short lowercase English URL slug (words separated by hyphens, no special characters) based on the translated title. Do not add explanations.'
    },
    {
      role: 'user',
      content: JSON.stringify({
        title: data.title || '',
        excerpt: data.excerpt || '',
        description: data.description || ''
      })
    }
  ]));

  const translatedTitle = (metaResult.title || data.title || '').trim();
  const translatedSlug = slugify(metaResult.slug || translatedTitle, {
    lower: true,
    strict: true,
    locale: 'en',
    remove: /[*+~.()'"!:@]/g
  });
  if (!translatedSlug) {
    throw new Error('Could not build a slug from the translated title');
  }

  const translatedContent = await translateContent(content);

  const translatedData = { ...data };
  if (data.title) translatedData.title = translatedTitle;
  if (data.excerpt) translatedData.excerpt = (metaResult.excerpt || data.excerpt).trim();
  if (data.description) translatedData.description = (metaResult.description || data.description).trim();
  translatedData.originalSlug = baseSlug;

  const newFilename = `${String(episodeNumber).padStart(2, '0')}-${translatedSlug}.md`;
  const enFilePath = path.join(EN_BLOG_DIR, newFilename);
  const newFrontmatter = yaml.dump(translatedData);
  fs.writeFileSync(enFilePath, `---\n${newFrontmatter}---\n${translatedContent}`, 'utf-8');
  console.log(`Translated and saved: ${newFilename} (from ${filename})`);

  return { deSlug: baseSlug, enSlug: translatedSlug };
}

function updateSlugMapping(mapping) {
  let existing = {};
  if (fs.existsSync(MAPPING_FILE)) {
    existing = JSON.parse(fs.readFileSync(MAPPING_FILE, 'utf-8'));
  }
  const merged = { ...existing, ...mapping };
  fs.writeFileSync(MAPPING_FILE, JSON.stringify(merged, null, 2));
}

async function main() {
  if (!process.env.OPENROUTER_API_KEY) {
    console.error('OPENROUTER_API_KEY is not set.');
    process.exit(1);
  }

  if (!fs.existsSync(EN_BLOG_DIR)) {
    fs.mkdirSync(EN_BLOG_DIR, { recursive: true });
  }

  const existingEnEpisodeNumbers = await getExistingEpisodeNumbers(EN_BLOG_DIR);
  console.log('Existing translated episode numbers:', existingEnEpisodeNumbers);

  const files = fs.readdirSync(DE_BLOG_DIR);
  const newFiles = files.filter(file => {
    if (file.endsWith('.md')) {
      try {
        const filePath = path.join(DE_BLOG_DIR, file);
        const fileContent = fs.readFileSync(filePath, 'utf-8');
        const { data } = matter(fileContent);
        const episodeNumber = data.episode;
        // Only translate if episode number exists and is not already translated
        return typeof episodeNumber === 'number' && !existingEnEpisodeNumbers.includes(episodeNumber);
      } catch (error) {
        console.error(`Error reading file ${file} for filtering:`, error);
        return false;
      }
    }
    return false;
  });

  console.log(`Translating ${newFiles.length} new episodes (${CONCURRENCY} at a time)...`);

  const queue = [...newFiles];
  const mappingUpdates = {};
  let failed = 0;

  async function worker() {
    while (queue.length > 0) {
      const file = queue.shift();
      try {
        const result = await translatePost(file);
        if (result) mappingUpdates[result.deSlug] = result.enSlug;
      } catch (error) {
        failed++;
        console.error(`Error processing ${file}:`, error.response?.data?.error?.message || error.message);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, Math.max(newFiles.length, 1)) }, worker));

  if (Object.keys(mappingUpdates).length > 0) {
    updateSlugMapping(mappingUpdates);
  }

  console.log(`Translation process completed. Failed: ${failed}`);
  if (failed > 0) {
    // Let the next run retry the failed posts instead of silently succeeding
    process.exit(1);
  }
}

main();
