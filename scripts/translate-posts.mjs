import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import axios from 'axios';
import matter from 'gray-matter';
import yaml from 'js-yaml';
import dotenv from 'dotenv';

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
            'HTTP-Referer': 'https://architektourist.de',
            'X-Title': 'Architektourist'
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

async function translatePost(filename) {
  const deFilePath = path.join(DE_BLOG_DIR, filename);
  const enFilePath = path.join(EN_BLOG_DIR, filename);

  try {
    const fileContent = fs.readFileSync(deFilePath, 'utf-8');
    const { data, content } = matter(fileContent);

    // Translate frontmatter
    const translatedData = { ...data };
    if (translatedData.title) {
      translatedData.title = await translateText(translatedData.title);
      translatedData.title = translatedData.title.replace(/([Aa])rchitectourist/g, (match, firstLetter) => 
        firstLetter === 'A' ? 'Architektourist' : 'architektourist'
      );
      translatedData.title = translatedData.title.replace(/([Aa])rchitectourist/g, (match, firstLetter) => 
        firstLetter === 'A' ? 'Architektourist' : 'architektourist'
      );
    }
    if (translatedData.excerpt) {
      translatedData.excerpt = await translateText(translatedData.excerpt);
      translatedData.excerpt = translatedData.excerpt.replace(/([Aa])rchitectourist/g, (match, firstLetter) => 
        firstLetter === 'A' ? 'Architektourist' : 'architektourist'
      );
      translatedData.excerpt = translatedData.excerpt.replace(/([Aa])rchitectourist/g, (match, firstLetter) => 
        firstLetter === 'A' ? 'Architektourist' : 'architektourist'
      );
    }
    if (translatedData.description) {
      translatedData.description = await translateText(translatedData.description);
      translatedData.description = translatedData.description.replace(/([Aa])rchitectourist/g, (match, firstLetter) => 
        firstLetter === 'A' ? 'Architektourist' : 'architektourist'
      );
      translatedData.description = translatedData.description.replace(/([Aa])rchitectourist/g, (match, firstLetter) => 
        firstLetter === 'A' ? 'Architektourist' : 'architektourist'
      );
    }
   
    // Translate content
    let translatedContent = await translateText(content);

    // Correct the spelling of "architektourist" and preserve capitalization
    translatedContent = translatedContent.replace(/([Aa])rchitectourist/g, (match, firstLetter) => 
      firstLetter === 'A' ? 'Architektourist' : 'architektourist'
    );
    translatedContent = translatedContent.replace(/([Aa])rchitectourist/g, (match, firstLetter) => 
      firstLetter === 'A' ? 'Architektourist' : 'architektourist'
    );

    if (!translatedContent) {
      console.warn(`Translation failed for ${filename}, skipping`);
      return;
    }

    // Reconstruct the file
    const newFrontmatter = yaml.dump(translatedData);
    const newFileContent = `---\n${newFrontmatter}---\n${translatedContent}`;

    fs.writeFileSync(enFilePath, newFileContent, 'utf-8');
    console.log(`Translated and saved: ${filename}`);
  } catch (error) {
    console.error(`Error processing ${filename}:`, error);
  }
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
      const match = file.match(/^(\d+)-/);
      if (match) {
        const episodeNumber = parseInt(match[1], 10);
        return !existingEnEpisodeNumbers.includes(episodeNumber);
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
