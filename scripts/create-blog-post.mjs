import fs from 'fs';
import { promises as fsPromises } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import matter from 'gray-matter';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BLOG_DIR = path.join(__dirname, '../src/content/blog/de');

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

async function createBlogPost(title) {
  if (!title) {
    console.error('Please provide a title for the blog post.');
    process.exit(1);
  }

  const slug = slugify(title);
  const date = formatDate(new Date());
  const filename = `${date}-${slug}.md`;
  const filePath = path.join(BLOG_DIR, filename);

  const frontmatter = {
    title: title,
    excerpt: "",
    description: "",
    publishDate: date,
    image: "/images/die_ki_kantine_cover.jpg", 
    category: "blog", 
    author: "michael_busch", 
    tags: [],
    display: 0, // Add this line for optional display control
  };

  const content = `---
${Object.entries(frontmatter).map(([key, value]) => {
  if (Array.isArray(value)) {
    return `${key}: ${JSON.stringify(value)}`;
  }
  return `${key}: "${value}"`;
}).join('\n')}
---

<!-- Write your blog post content here -->
`;

  try {
    await fsPromises.writeFile(filePath, content, 'utf-8');
    console.log(`Successfully created blog post: ${filePath}`);
  } catch (error) {
    console.error(`Error creating blog post: ${error}`);
    process.exit(1);
  }
}

const args = process.argv.slice(2);
const postTitle = args.join(' ');

createBlogPost(postTitle);
