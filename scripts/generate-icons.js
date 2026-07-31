#!/usr/bin/env node

// Generate EyeFlow extension icons
// Run: node scripts/generate-icons.js

const fs = require('fs');
const path = require('path');

// Simple SVG to PNG would require canvas - for now we'll create placeholder instructions
const iconSizes = [16, 48, 128];

const readme = `
# EyeFlow Extension Icons

Replace these placeholder files with actual PNG icons:

${iconSizes.map(size => `- icons/icon${size}.png (${size}x${size}px)`).join('\n')}

## Creating Icons

### Option 1: Use the SVG source
1. Open icons/icon16.svg in a browser
2. Take screenshots at the required sizes
3. Save as PNG

### Option 2: Use an online converter
1. Upload the SVG to https://convertio.co/svg-png/
2. Download at each required size

### Option 3: Use ImageMagick
\`\`\`bash
# Convert SVG to PNG at different sizes
convert icons/icon16.svg -resize 16x16 icons/icon16.png
convert icons/icon16.svg -resize 48x48 icons/icon48.png
convert icons/icon16.svg -resize 128x128 icons/icon128.png
\`\`\`
`;

// Write README
fs.writeFileSync(path.join(__dirname, '../extension/icons/README.md'), readme.trim());

console.log('Generated icons/README.md');
console.log('Please create PNG icons for the extension to work properly.');
