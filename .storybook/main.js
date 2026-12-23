// .storybook/main.js
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineMain } from '@storybook/react-webpack5/node';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(__dirname, '../src');

export default defineMain({
  framework: '@storybook/react-webpack5',
  stories: [
    '../src/**/*.stories.@(js|jsx|mjs|ts|tsx)',
    '../storybook-pages/**/*.stories.@(js|jsx|mjs|ts|tsx)',
  ],
  addons: [
    '@storybook/addon-webpack5-compiler-swc',
    '@storybook/addon-docs',
  ],
  staticDirs: ['../storybook-assets'],
  async webpackFinal(config, options) {
    const { createStorybookWebpackFinal } = await import('../webpack.config.js');
    const applySharedWebpack = createStorybookWebpackFinal({
      html: { rootDir: srcDir },
    });
    const result = await applySharedWebpack(config, options);
    const scssRule = result.module.rules.find((rule) =>
      Array.isArray(rule.use) && rule.use.some((loader) => loader?.loader === 'sass-loader'));
    if (!scssRule) throw new Error('Storybook SCSS loader configuration was not found.');
    const entry = path.join(srcDir, 'styles/index.scss');
    const originalExclude = scssRule.exclude;
    const originalUse = scssRule.use;
    const referencedUse = originalUse.slice(1).map((loader, index) =>
      typeof loader === 'string' ? loader : { ...loader, ident: loader.ident || `caweb-scss-loader-${index}` });
    scssRule.exclude = [...(Array.isArray(originalExclude) ? originalExclude : originalExclude ? [originalExclude] : []), entry];
    scssRule.use = ({ resource }) => [
      {
        loader: 'style-loader',
        ident: `caweb-scss-style:${resource}`,
        options: {
          attributes: { 'data-caweb-stylesheet': path.relative(path.dirname(srcDir), resource).split(path.sep).join('/') },
        },
      },
      ...referencedUse,
    ];
    result.module.rules.push({
      ...scssRule,
      exclude: originalExclude,
      include: entry,
      use: [
        { loader: 'style-loader', options: { attributes: { 'data-caweb-main-styles': 'true' } } },
        ...originalUse.slice(1),
      ],
    });
    return result;
  },
});
