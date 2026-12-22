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
    return applySharedWebpack(config, options);
  },
});
