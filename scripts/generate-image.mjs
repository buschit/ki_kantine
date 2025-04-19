import { createCanvas } from 'canvas';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Create a 1200x630 canvas
const canvas = createCanvas(1200, 630);
const ctx = canvas.getContext('2d');

// Fill background with purple
ctx.fillStyle = '#6B46C1';
ctx.fillRect(0, 0, 1200, 630);

// Add text
ctx.font = 'bold 60px Arial';
ctx.fillStyle = 'white';
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillText('Architektourist', 600, 315);

// Save the image
const buffer = canvas.toBuffer('image/jpeg');
fs.writeFileSync(path.join(__dirname, '../public/images/podcast-default.jpg'), buffer);
console.log('Default podcast image generated successfully!'); 