// scripts/clean-icons.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cssPath = path.resolve(__dirname, '../src/icon-library/style.css');

const css = fs.readFileSync(cssPath, 'utf8');
const cleaned = css
  .replace(/^\s*speak:\s*never;\r?\n/gm, '')
  .replace(/^\s*line-height:\s*[^;]+;\r?\n/gm, '')
  .replace(/(content:\s*[^;!]+?)(?:\s*!important)?;/g, '$1 !important;');

fs.writeFileSync(cssPath, cleaned);
console.log('Cleaned speak, line-height, and enforced !important on content in src/icon-library/style.css');
