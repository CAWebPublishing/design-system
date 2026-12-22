// scripts/optimize-svg.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { optimize } from 'svgo';
import svgoConfig from './svgo.config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const inputPath = path.resolve(
  __dirname,
  '..',
  process.argv[2] || 'src/icon-library/fonts/CaGov.svg'
);

const rawSvg = fs.readFileSync(inputPath, 'utf8');

// Temporarily mask hex/decimal XML character entities so SVGO's XML parser
// does not hit its 500-entity expansion limit, then restore them verbatim.
const maskedSvg = rawSvg
  .replace(/&#x([0-9a-fA-F]+);/g, '__HEX_$1__')
  .replace(/&#([0-9]+);/g, '__DEC_$1__');

const result = optimize(maskedSvg, {
  path: inputPath,
  ...svgoConfig,
});

const restoredSvg = result.data
  .replace(/__HEX_([0-9a-fA-F]+)__/g, '&#x$1;')
  .replace(/__DEC_([0-9]+)__/g, '&#$1;');

fs.writeFileSync(inputPath, restoredSvg, 'utf8');
console.log(`Optimized ${path.relative(process.cwd(), inputPath)}`);
