import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import matter from 'gray-matter';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BLOG_DIR_DE = path.join(__dirname, '../src/content/blog/de');
const BLOG_DIR_EN = path.join(__dirname, '../src/content/blog/en');
const SITEMAP_PATH = path.join(__dirname, '../public/sitemap.xml');

const BASE_URL = 'https://ki-kantine.de';

// Erweiterte XML-Namensräume
const XML_NAMESPACES = `xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
    xmlns:xhtml="http://www.w3.org/1999/xhtml"
    xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
    xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"`;

async function getBlogPosts(dir) {
    if (!fs.existsSync(dir)) {
        console.error(`Directory does not exist: ${dir}`);
        return [];
    }

    console.log(`\nScanning directory: ${dir}`);
    const files = fs.readdirSync(dir);
    console.log(`Found ${files.length} files in ${dir}`);
    const posts = [];

    for (const file of files) {
        if (file.endsWith('.md')) {
            const filePath = path.join(dir, file);
            console.log(`\nProcessing file: ${filePath}`);
            
            const content = fs.readFileSync(filePath, 'utf-8');
            const { data } = matter(content);
            
            const lang = dir.endsWith('/de') ? 'de' : 'en';
            const slug = file.replace('.md', '');
            const fullSlug = `${lang}/${slug}`;
            
            console.log(`Language: ${lang}`);
            console.log(`Slug: ${fullSlug}`);
            console.log(`Publish Date: ${data.publishDate}`);
            
            posts.push({
                fullSlug,
                lang,
                publishDate: data.publishDate,
                lastmod: data.lastmod || data.publishDate,
                title: data.title,
                image: data.image,
                excerpt: data.excerpt
            });
        }
    }

    return posts;
}

function getAlternateLanguageUrl(post, allPosts) {
    const targetLang = post.lang === 'de' ? 'en' : 'de';
    const baseSlug = post.fullSlug.split('/')[1]; // Entferne Sprachpräfix
    return allPosts.find(p => p.lang === targetLang && p.fullSlug.endsWith(baseSlug));
}

function formatISODate(date) {
    return new Date(date).toISOString();
}

async function generateSitemap() {
    try {
        const dePosts = await getBlogPosts(BLOG_DIR_DE);
        const enPosts = await getBlogPosts(BLOG_DIR_EN);
        const allPosts = [...dePosts, ...enPosts];

        // XML Header
        let sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n`;
        sitemap += `<urlset ${XML_NAMESPACES}>\n`;

        // Hauptseiten mit Sprachvarianten
        sitemap += `  <url>
    <loc>${BASE_URL}</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
    <xhtml:link rel="alternate" hreflang="de" href="${BASE_URL}/de"/>
    <xhtml:link rel="alternate" hreflang="en" href="${BASE_URL}/en"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${BASE_URL}/de"/>
  </url>
  <url>
    <loc>${BASE_URL}/de</loc>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
    <xhtml:link rel="alternate" hreflang="de" href="${BASE_URL}/de"/>
    <xhtml:link rel="alternate" hreflang="en" href="${BASE_URL}/en"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${BASE_URL}/de"/>
  </url>
  <url>
    <loc>${BASE_URL}/en</loc>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
    <xhtml:link rel="alternate" hreflang="de" href="${BASE_URL}/de"/>
    <xhtml:link rel="alternate" hreflang="en" href="${BASE_URL}/en"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${BASE_URL}/de"/>
  </url>\n`;

        // Blog Posts mit Sprachvarianten und Bildern
        for (const post of allPosts) {
            const postUrl = `${BASE_URL}/${post.fullSlug}`;
            const alternatePost = getAlternateLanguageUrl(post, allPosts);
            
            sitemap += `  <url>
    <loc>${postUrl}</loc>
    <lastmod>${formatISODate(post.lastmod || post.publishDate)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
    <xhtml:link rel="alternate" hreflang="${post.lang}" href="${postUrl}"/>\n`;

            // Füge Alternate-Language-Link hinzu, wenn verfügbar
            if (alternatePost) {
                const alternateUrl = `${BASE_URL}/${alternatePost.fullSlug}`;
                sitemap += `    <xhtml:link rel="alternate" hreflang="${alternatePost.lang}" href="${alternateUrl}"/>\n`;
            }

            // Füge Bild-Informationen hinzu, wenn verfügbar
            if (post.image) {
                sitemap += `    <image:image>
      <image:loc>${post.image.startsWith('http') ? post.image : `${BASE_URL}${post.image}`}</image:loc>
      <image:title>${post.title.replace(/&nbsp;/g, ' ').replace(/&/g, '+')}</image:title>
      <image:caption>${(post.excerpt || '').replace(/&nbsp;/g, ' ').replace(/&/g, '+')}</image:caption>
    </image:image>\n`;
            }

            sitemap += `  </url>\n`;
        }

        sitemap += '</urlset>';

        // Schreibe die Sitemap
        fs.writeFileSync(SITEMAP_PATH, sitemap);
        console.log('\nSitemap wurde erfolgreich generiert!');
        console.log(`Anzahl der Einträge: ${allPosts.length + 3}`); // +3 für Hauptseiten

    } catch (error) {
        console.error('\nFehler beim Generieren der Sitemap:', error);
        console.error('Stack:', error.stack);
    }
}

// Führe die Generierung aus
generateSitemap();
