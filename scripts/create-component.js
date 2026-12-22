// scripts/create-component.js
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flags = new Set(args.filter((arg) => arg.startsWith('--')));
const positional = args.filter((arg) => !arg.startsWith('--'));

const rawName = positional[0];
const rawFolder = positional[1] || 'components';
const includeStory = !flags.has('--no-story');

if (!rawName) {
  console.error(
    'Usage: npm run create:component -- <component-name> [relative-src-folder] [--no-story]'
  );
  process.exit(1);
}

const slug = rawName
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

if (!slug) {
  console.error(`Invalid component name: "${rawName}"`);
  process.exit(1);
}

const pascalName = slug
  .split('-')
  .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
  .join('');

const normalizedFolder = rawFolder.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
const targetDir = path.resolve(process.cwd(), 'src', normalizedFolder, slug);

if (fs.existsSync(targetDir)) {
  console.error(`Directory already exists: ${path.relative(process.cwd(), targetDir)}`);
  process.exit(1);
}

fs.mkdirSync(targetDir, { recursive: true });

const defaultAttributes = {
  className: '',
};

const attributes = {
  className: {
    label: 'Custom CSS Class',
    type: 'string',
    priority: 1,
    category: pascalName,
    description: `Additional CSS classes applied to the ${slug} root element.`,
  },
};

const jsxContent = `import defaultAttributes from './default-attributes.json';
import './styles.scss';

export default function ${pascalName}(props) {
  const { className } = { ...defaultAttributes, ...props };
  const classes = ['${slug}', className].filter(Boolean).join(' ');

  return <div className={classes} />;
}
`;

const htmlContent = `<div class="${slug}"></div>\n`;

const scssContent = `@import 'bootstrap/core';

// scss-docs-start caweb-${slug}
// scss-docs-end caweb-${slug}
`;

const filesToWrite = [
  ['default-attributes.json', `${JSON.stringify(defaultAttributes, null, 2)}\n`],
  ['attributes.json', `${JSON.stringify(attributes, null, 2)}\n`],
  [`${slug}.jsx`, jsxContent],
  [`${slug}.html`, htmlContent],
  ['styles.scss', scssContent],
];

if (includeStory) {
  const storySection = normalizedFolder.startsWith('semantics')
    ? `Semantics/${pascalName}`
    : `Components/${pascalName}`;
  const buildArgTypesPath = path
    .relative(
      targetDir,
      path.resolve(process.cwd(), '.storybook/utils/buildArgTypes')
    )
    .replace(/\\/g, '/');
  const importPath = buildArgTypesPath.startsWith('.')
    ? buildArgTypesPath
    : `./${buildArgTypesPath}`;

  const storyContent = `import ${pascalName} from './${slug}';
import attributes from './attributes.json';
import defaultAttributes from './default-attributes.json';
import {
  applyPriorityOrder,
  buildArgTypes,
  buildArgs,
} from '${importPath}';

const { argTypes, args } = applyPriorityOrder(
  buildArgTypes(attributes, defaultAttributes),
  buildArgs(attributes, defaultAttributes)
);

export default {
  title: '${storySection}',
  component: ${pascalName},
  argTypes,
  args,
};

export const Default = {};
`;

  filesToWrite.push([`${slug}.stories.jsx`, storyContent]);
}

const listedFiles = [...filesToWrite.map(([name]) => name), 'README.md'].sort();
const readmeContent = `# ${pascalName}

${listedFiles.map((name) => `- \`${name}\``).join('\n')}
`;

filesToWrite.push(['README.md', readmeContent]);

for (const [filename, content] of filesToWrite) {
  fs.writeFileSync(path.join(targetDir, filename), content, 'utf8');
}

console.log(`Created ${path.relative(process.cwd(), targetDir)}/`);
for (const [filename] of filesToWrite) {
  console.log(`  - ${filename}`);
}
