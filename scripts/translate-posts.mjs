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

// OpenRouter configuration
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'mistralai/mistral-small-3.1-24b-instruct:free';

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

async function translateText(text) {
  const chunkSize = 1000;
  let translatedText = '';

  for (let i = 0; i < text.length; i += chunkSize) {
    const chunk = text.substring(i, i + chunkSize);
    try {
      const response = await axios.post(
        OPENROUTER_API_URL,
        {
          model: OPENROUTER_MODEL,
          messages: [
            {
              role: 'system',
              content: 'You are a professional translator. Translate the following text from German to English. Do not translate the word "Architektourist". Do not add any explanations or additional text.'
            },
            {
              role: 'user',
              content: chunk
            }
          ]
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
            'HTTP-Referer': 'https://ki-kantine.de',
            'X-Title': 'Ki Kantine'
          }
        }
      );

      const translatedChunk = response.data.choices[0].message.content;
      translatedText += translatedChunk;
    } catch (error) {
      console.error('Error translating text:', error);
      translatedText += chunk; // Keep original chunk if translation fails
    }
  }

  return translatedText;
}

async function translateAndSlugify(text) {
  const translated = await translateText(text);
  return slugify(translated, {
    lower: true,
    strict: true,
    locale: 'en',
    remove: /[*+~.()'"!:@]/g
  });
}

async function translatePost(filename) {
  const deFilePath = path.join(DE_BLOG_DIR, filename);
  const fileContent = fs.readFileSync(deFilePath, 'utf-8');
  const { data, content } = matter(fileContent);

  try {
    // Übersetze den Titel für den neuen Slug
    const baseSlug = filename.match(/^\d+-(.+)\.md$/)?.[1] || slugify(data.title, {lower: true, strict: true, locale: 'en', remove: /[*+~.()'"!:@]/g});
    const translatedSlug = await translateAndSlugify(baseSlug);
    const episodeNumber = data.episode;
    if (typeof episodeNumber !== 'number') {
      console.warn(`Skipping translation for ${filename} because episode number is not a number.`);
      return;
    }
    const newFilename = `${String(episodeNumber).padStart(2, '0')}-${translatedSlug}.md`;
    const enFilePath = path.join(EN_BLOG_DIR, newFilename);

    // Translate frontmatter
    const translatedData = { ...data };
    if (translatedData.title) {
      translatedData.title = await translateText(translatedData.title);
    }
    if (translatedData.excerpt) {
      translatedData.excerpt = await translateText(translatedData.excerpt);
    }
    if (translatedData.description) {
      translatedData.description = await translateText(translatedData.description);
    }

    // Füge Original-Slug als Referenz hinzu
    translatedData.originalSlug = baseSlug;
    
    // Translate content
    let translatedContent = await translateText(content);

    // Reconstruct the file
    const newFrontmatter = yaml.dump(translatedData);
    const newFileContent = `---\n${newFrontmatter}---\n${translatedContent}`;

    fs.writeFileSync(enFilePath, newFileContent, 'utf-8');
    console.log(`Translated and saved: ${newFilename} (from ${filename})`);
    
    // Erstelle eine Mapping-Datei für Slug-Referenzen
    updateSlugMapping(baseSlug, translatedSlug);

  } catch (error) {
    console.error(`Error processing ${filename}:`, error);
  }
}

// Funktion zum Aktualisieren der Slug-Mapping-Datei
function updateSlugMapping(deSlug, enSlug) {
  const mappingFile = path.join(__dirname, '../src/data/slug-mapping.json');
  let mapping = {};
  
  if (fs.existsSync(mappingFile)) {
    mapping = JSON.parse(fs.readFileSync(mappingFile, 'utf-8'));
  }
  
  mapping[deSlug] = enSlug;
  fs.writeFileSync(mappingFile, JSON.stringify(mapping, null, 2));
}

async function main() {
  // Create the /en directory if it doesn't exist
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
        return false; // Exclude file if reading fails
      }
    }
    return false;
  });

  console.log(`Translating ${newFiles.length} new episodes...`);
  for (const file of newFiles) {
    await translatePost(file);
  }

  console.log('Translation process completed.');
}

main();
