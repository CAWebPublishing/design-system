#!/usr/bin/env node
// scripts/create-component.js
// Scaffolds a new CAWebPublishing Design System component or semantic section

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rawArgs = process.argv.slice(2);
const noStory = rawArgs.includes('--no-story');
const positionalArgs = rawArgs.filter((arg) => !arg.startsWith('--'));

const rawName = positionalArgs[0];
const targetDirArg = positionalArgs[1] || 'components'; // e.g., "components", "semantics", or "semantics/header"

if (!rawName) {
  console.error('Usage: npm run create:component -- <component-name> [relative-src-folder] [--no-story]');
  console.error('Example: npm run create:component -- navigation semantics/header --no-story');
  process.exit(1);
}

const slug = rawName
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9-]+/g, '-')
  .replace(/^-+|-+$/g, '');

const pascalName = slug
  .split('-')
  .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
  .join('');

const componentDir = path.resolve(__dirname, '..', 'src', targetDirArg, slug);

if (fs.existsSync(componentDir)) {
  console.error(`Error: Directory already exists at ${componentDir}`);
  process.exit(1);
}

fs.mkdirSync(componentDir, { recursive: true });

// Compute relative path from src/<targetDirArg>/<slug> back to .storybook/utils/buildArgTypes
const depth = targetDirArg.split('/').filter(Boolean).length + 2;
const buildArgTypesImport = `${'../'.repeat(depth)}.storybook/utils/buildArgTypes`;

// 1. default-attributes.json
const defaultAttributes = {
  className: '',
};

// 2. attributes.json
const attributes = {
  className: {
    label: 'Custom CSS Class',
    type: 'string',
    category: pascalName,
    description: `Additional CSS classes applied to the ${pascalName} wrapper`,
  },
};

// 3. <slug>.jsx
const jsxContent = `import React from 'react';
import defaultAttributes from './default-attributes.json';
import './styles.scss';

export const ${pascalName} = ({
  className = defaultAttributes.className,
  children,
}) => {
  const classes = ['${slug}', className].filter(Boolean).join(' ');

  return (
    <div className={classes}>
      {children}
    </div>
  );
};

export default ${pascalName};
`;

// 4. <slug>.html
const htmlContent = `<div class="${slug}">
  <!-- ${pascalName} markup -->
</div>
`;

// 5. <slug>.stories.jsx (skipped when --no-story is passed)
const storyCategory = targetDirArg.startsWith('semantics') ? 'Semantics' : 'Components';
const storiesContent = `import ${pascalName}Component from './${slug}';
import attributes from './attributes.json';
import defaultAttributes from './default-attributes.json';
import buildArgTypes from '${buildArgTypesImport}';

export default {
  title: '${storyCategory}/${pascalName}',
  component: ${pascalName}Component,
  argTypes: buildArgTypes(attributes, defaultAttributes),
  args: defaultAttributes,
};

export const ${pascalName} = (args) => <${pascalName}Component {...args} />;
`;

// 6. styles.scss
const scssContent = `// src/${targetDirArg}/${slug}/styles.scss
@import 'bootstrap/core';

// scss-docs-start ${slug}
.${slug} {
  // Add ${pascalName} component styles here
}
// scss-docs-end ${slug}
`;

// 7. README.md
const readmeFilesList = [
  `- \`${slug}.jsx\` — React component implementation`,
  `- \`${slug}.html\` — Static HTML partial`,
  ...(!noStory ? [`- \`${slug}.stories.jsx\` — Storybook stories and Controls configuration`] : []),
  `- \`styles.scss\` — Component stylesheet (\`@import 'bootstrap/core';\`)`,
  `- \`attributes.json\` — Attribute metadata, labels, types, and categories`,
  `- \`default-attributes.json\` — Default prop values`,
].join('\n');

const readmeContent = `# ${pascalName}

CAWebPublishing Design System \`${pascalName}\` component (\`src/${targetDirArg}/${slug}\`).

## Files

${readmeFilesList}
`;

fs.writeFileSync(
  path.join(componentDir, 'default-attributes.json'),
  JSON.stringify(defaultAttributes, null, 2) + '\n'
);
fs.writeFileSync(
  path.join(componentDir, 'attributes.json'),
  JSON.stringify(attributes, null, 2) + '\n'
);
fs.writeFileSync(path.join(componentDir, `${slug}.jsx`), jsxContent);
fs.writeFileSync(path.join(componentDir, `${slug}.html`), htmlContent);
if (!noStory) {
  fs.writeFileSync(path.join(componentDir, `${slug}.stories.jsx`), storiesContent);
}
fs.writeFileSync(path.join(componentDir, 'styles.scss'), scssContent);
fs.writeFileSync(path.join(componentDir, 'README.md'), readmeContent);

console.log(`Created ${pascalName} at src/${targetDirArg}/${slug}/`);
