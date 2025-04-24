import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import matter from 'gray-matter';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BLOG_DIR_DE = path.join(__dirname, '../src/content/blog/de');
const BLOG_DIR_EN = path.join(__dirname, '../src/content/blog/en');
const SITEMAP_PATH = path.join(__dirname, '../public/sitemap.xml');

const BASE_URL = 'https://ki-kantine.de';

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
            
            // Bestimme die Sprache basierend auf dem Verzeichnis
            const lang = dir.endsWith('/de') ? 'de' : 'en';
            
            // Erstelle den slug basierend auf der Episodennummer und dem Dateinamen
            const slug = file.replace('.md', '');
            const fullSlug = `${lang}/${slug}`;
            
            console.log(`Language: ${lang}`);
            console.log(`Slug: ${fullSlug}`);
            console.log(`Publish Date: ${data.publishDate}`);
            
            posts.push({
                fullSlug,
                lang,
                publishDate: data.publishDate,
                lastmod: data.lastmod || data.publishDate
            });
        }
    }

    console.log(`\nProcessed ${posts.length} posts from ${dir}`);
    posts.forEach(post => {
        console.log(`- ${post.fullSlug} (${post.lang})`);
    });
    
    return posts;
}

async function generateSitemap() {
    try {
        // Hole alle Posts aus beiden Sprachverzeichnissen
        console.log('\nGetting German posts...');
        const dePosts = await getBlogPosts(BLOG_DIR_DE);
        
        console.log('\nGetting English posts...');
        const enPosts = await getBlogPosts(BLOG_DIR_EN);
        
        // Kombiniere alle Posts
        const allPosts = [...dePosts, ...enPosts];

        // Entferne echte Duplikate (gleicher fullSlug)
        const uniquePosts = allPosts.filter((post, index, self) =>
            index === self.findIndex((p) => p.fullSlug === post.fullSlug)
        );

        console.log('\nFinal post count:');
        console.log('German posts:', dePosts.length);
        console.log('English posts:', enPosts.length);
        console.log('Total unique posts:', uniquePosts.length);

        // XML Header
        let sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n';
        sitemap += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

        // Hauptseiten
        sitemap += `  <url>
    <loc>${BASE_URL}</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${BASE_URL}/blog</loc>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>\n`;

        // Blog Posts
        for (const post of uniquePosts) {
            const postDate = new Date(post.lastmod || post.publishDate);
            console.log(`\nAdding to sitemap: ${post.fullSlug} (${post.lang})`);
            sitemap += `  <url>
    <loc>${BASE_URL}/blog/${post.fullSlug}</loc>
    <lastmod>${postDate.toISOString().split('T')[0]}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>\n`;
        }

        sitemap += '</urlset>';

        // Schreibe die Sitemap
        fs.writeFileSync(SITEMAP_PATH, sitemap);
        console.log('\nSitemap wurde erfolgreich generiert!');
        console.log(`Anzahl der Einträge: ${uniquePosts.length + 2}`); // +2 für Hauptseite und Blog-Übersicht

    } catch (error) {
        console.error('\nFehler beim Generieren der Sitemap:', error);
        console.error('Stack:', error.stack);
    }
}

// Führe die Generierung aus
generateSitemap();