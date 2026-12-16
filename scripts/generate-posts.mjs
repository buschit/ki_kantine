import Parser from 'rss-parser';
import matter from 'gray-matter';
import fs from 'fs';
import { promises as fsPromises } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import fetch from 'node-fetch';
import sharp from 'sharp';
import TurndownService from 'turndown';

const turndownService = new TurndownService()

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const parser = new Parser({
  customFields: {
    item: [
      ['itunes:duration', 'duration'],
      ['itunes:episode', 'episode'],
      ['itunes:summary', 'summary'],
      ['itunes:keywords', 'keywords'],
      ['image', 'episodeImage'],
      ['enclosure', 'enclosure']],
  },
});

const RSS_URL = 'https://letscast.fm/podcasts/die-ki-kantine-ecf77ca9/feed';
const BLOG_DIR = path.join(__dirname, '../src/content/blog/de');
const IMAGES_DIR = path.join(__dirname, '../public/images/episodes');
const CHANNEL_LOGO_PATH = path.join(__dirname, '../public/images/channel-logo.jpg');

async function getExistingData() {
  const files = await fsPromises.readdir(BLOG_DIR);
  const episodeNumbers = [];
  const links = new Set();

  for (const file of files) {
    if (file.endsWith('.md')) {
      const filePath = path.join(BLOG_DIR, file);
      try {
        const fileContent = await fsPromises.readFile(filePath, 'utf-8');
        const { data } = matter(fileContent);
        if (data.episode !== undefined && data.episode !== null) {
          episodeNumbers.push(Number(data.episode));
        }
        if (data.link) {
          links.add(String(data.link).trim());
        }
      } catch (error) {
        console.error(`Error reading metadata from ${file}:`, error);
      }
    }
  }

  return { episodeNumbers, links };
}

async function downloadImage(url, filename) {
  const filepath = path.join(IMAGES_DIR, filename);

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to download image: ${response.status}`);
    }

    const buffer = await response.arrayBuffer();

    await sharp(buffer)
      .resize({
        width: 800,
        height: 800,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .toFile(filepath);

    return filepath;
  } catch (error) {
    console.error('Error downloading image:', error);
    throw error;
  }
}

async function downloadChannelImage(url) {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to download channel image: ${response.status}`);
    }

    const buffer = await response.arrayBuffer();

    await sharp(buffer)
      .resize({
        width: 800,
        height: 800,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .toFile(CHANNEL_LOGO_PATH);

    console.log('Successfully downloaded channel image');
  } catch (error) {
    console.error('Error downloading channel image:', error);
  }
}

async function cleanDirectories() {
  await fsPromises.rm(BLOG_DIR, { recursive: true, force: true });
  await fsPromises.mkdir(BLOG_DIR, { recursive: true });
  await fsPromises.rm(IMAGES_DIR, { recursive: true, force: true });
  await fsPromises.mkdir(IMAGES_DIR, { recursive: true });
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function formatDate(date) {
  return new Date(date).toISOString().split('T')[0];
}

function escapeYaml(text) {
  if (!text) return '';
  // Escape quotes and remove any problematic characters
  return text
    .replace(/"/g, '\\"')
    .replace(/\n/g, ' ')
    .replace(/\r/g, ' ')
    .replace(/\\/g, '\\\\')
    .trim();
}

function formatContent(text) {
  if (!text) return '';
  
  // Convert HTML links to Markdown links with target="_blank"
  text = turndownService.turndown(text);
  return text
    .replace(/"/g, '\\"')
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .trim();
}

function cleanExcerpt(text) {
  if (!text) return '';
  // Remove all HTML tags and decode HTML entities
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/"/g, '"')
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .trim()
    .substring(0, 200);
}

function convertDurationToSeconds(duration) {
  if (!duration) return 0;
  const parts = duration.split(':').map(Number);
  if (parts.length === 3) {
    // HH:MM:SS format
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  } else if (parts.length === 2) {
    // MM:SS format
    return parts[0] * 60 + parts[1];
  }
  return 0;
}

async function generatePost(item, episodeNumber) {
  const slug = slugify(item.title);
  const date = formatDate(item.pubDate);
  const audioUrl = item.enclosure?.url || '';
  const durationInSeconds = convertDurationToSeconds(item.duration);
  
  // Extract episode ID from the link
  const episodeId = item.link.split('/episode/')[1]?.split('/')[0];
  
  // Parse keywords into an array and clean them
  const keywords = item.keywords ? 
    item.keywords.split(',').map(k => k.trim().toLowerCase()) : 
    ['podcast', 'architektur', 'bautechnik', 'baukultur'];
  
  // Handle image
  let imageUrl = '/images/podcast-default.jpg';
  
  // Try to get image URL from the episode's image tag
  const possibleImageUrl = item.episodeImage?.url;
    
  if (possibleImageUrl) {
    const imageFilename = `${String(episodeNumber).padStart(2, '0')}-${slug}.jpg`;
    try {
      console.log(`Downloading image for episode ${episodeNumber} from ${possibleImageUrl}`);
      await downloadImage(possibleImageUrl, imageFilename);
      imageUrl = `/images/episodes/${imageFilename}`;
      console.log(`Successfully downloaded image for episode ${episodeNumber}`);
    } catch (error) {
      console.warn(`Failed to download image for episode ${episodeNumber}, using default image:`, error.message);
    }
  } else {
    console.log(`No image found for episode ${episodeNumber}, using default image`);
  }
  
  const summary = cleanExcerpt(item.summary || item.content || '');
  let mainContent = formatContent(item.content || item.summary || '');
  
  
  const content = `---
title: "${escapeYaml(item.title)}"
excerpt: "${escapeYaml(summary)}..."
description: "KI Kantine Podcast: ${escapeYaml(item.title)} - Ein Podcast für die Mittagspause, der hilft, bei Themen wie ${keywords.join(', ')} am Ball zu bleiben."
publishDate: "${date}"
image: "${imageUrl}"
category: "podcast"
author: "michael_busch"
tags: ${JSON.stringify([...keywords])}
duration: "${item.duration || 'N/A'}"
episode: ${episodeNumber}
link: "${item.link}"
audioUrl: "${escapeYaml(audioUrl)}"
---

${mainContent}
`;

  const filePath = path.join(BLOG_DIR, `${String(episodeNumber).padStart(2, '0')}-${slug}.md`);
  await fsPromises.writeFile(filePath, content, 'utf-8');
}

async function main() {
  try {
    console.log('Fetching RSS feed...');
    const feed = await parser.parseURL(RSS_URL);
    console.log('Feed image URL:', feed.image?.url);

    const { episodeNumbers: existingEpisodeNumbers, links: existingLinks } = await getExistingData();
    console.log('Existing episode numbers:', existingEpisodeNumbers);

    // Download channel image
    if (feed.image?.url) {
      console.log('Downloading channel image...');
      await downloadChannelImage(feed.image.url);
    } else {
      console.log('No channel image found in RSS feed.');
    }

    // Sort items by date, newest first
    const sortedItems = [...feed.items].sort((a, b) =>
      new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime()
    );

    // Skip items that already exist (by link or episode number)
    const explicitNumbers = sortedItems
      .map(item => Number(item.episode))
      .filter(number => Number.isFinite(number));
    let nextEpisodeNumber = Math.max(0, ...existingEpisodeNumbers, ...explicitNumbers) + 1;

    const newEpisodes = sortedItems.filter(item => {
      const link = item.link ? String(item.link).trim() : '';
      if (link && existingLinks.has(link)) return false;
      const explicitNumber = Number(item.episode);
      if (Number.isFinite(explicitNumber) && existingEpisodeNumbers.includes(explicitNumber)) return false;
      return true;
    });

    console.log(`Processing ${newEpisodes.length} new episodes...`);
    // Process oldest first so episodes without a number get increasing numbers
    for (const item of newEpisodes.reverse()) {
      const explicitNumber = Number(item.episode);
      const episodeNumber = Number.isFinite(explicitNumber) ? explicitNumber : nextEpisodeNumber++;
      await generatePost(item, episodeNumber);
    }

    console.log('Blog posts generated successfully!');
  } catch (error) {
    console.error('Error generating blog posts:', error);
    process.exit(1);
  }
}

main();
