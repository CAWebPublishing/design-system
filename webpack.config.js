// webpack.config.js
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import posthtmlInclude from 'posthtml-include';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultSrcDir = path.resolve(__dirname, 'src');
const defaultNodeModulesDir = path.resolve(__dirname, 'node_modules');

/**
 * Shared module resolution aliases and extensions.
 */
export function createSharedResolve({ srcDir = defaultSrcDir, extraAliases = {} } = {}) {
  return {
    alias: {
      '@src': srcDir,
      '@components': path.join(srcDir, 'components'),
      '@styles': path.join(srcDir, 'styles'),
      ...extraAliases,
    },
    extensions: ['.js', '.jsx', '.json'],
  };
}

/**
 * Rule for compiling .html templates with posthtml-include.
 */
export function createHtmlRule({ rootDir = defaultSrcDir } = {}) {
  return {
    test: /\.html$/i,
    use: [
      {
        loader: 'html-loader',
        options: { esModule: false },
      },
      {
        loader: 'posthtml-loader',
        options: {
          plugins: [posthtmlInclude({ root: rootDir })],
        },
      },
    ],
  };
}

/**
 * Rule for compiling .scss / .css files with Bootstrap 5.3+ loadPaths,
 * resolve-url-loader (for relative font URLs), and deprecation filters.
 */
export function createScssRule({
  extractLoader = 'style-loader',
  srcDir = defaultSrcDir,
  nodeModulesDir = defaultNodeModulesDir,
  sassOptions = {},
} = {}) {
  const defaultLoadPaths = [path.join(srcDir, 'styles'), nodeModulesDir];
  const mergedLoadPaths = Array.from(
    new Set([...defaultLoadPaths, ...(sassOptions.loadPaths || [])])
  );

  return {
    test: /\.s?css$/i,
    use: [
      extractLoader,
      'css-loader',
      {
        loader: 'resolve-url-loader',
        options: {
          sourceMap: true,
        },
      },
      {
        loader: 'sass-loader',
        options: {
          sourceMap: true,
          ...sassOptions,
          sassOptions: {
            quietDeps: true,
            loadPaths: mergedLoadPaths,
            silenceDeprecations: [
              'global-builtin',
              'import',
              'color-functions',
              'if-function',
            ],
            ...(sassOptions.sassOptions || {}),
          },
        },
      },
    ],
  };
}

/**
 * Rules for font files and SVGs (emitted into fonts/[name][ext] for CSS/font usage,
 * and inlined as data URIs when imported from JS/JSX).
 */
export function createAssetRules() {
  return [
    {
      test: /\.(woff|woff2|eot|ttf|otf)$/i,
      type: 'asset/resource',
      generator: {
        filename: 'fonts/[name][ext]',
      },
    },
    {
      test: /\.svg$/i,
      issuer: /\.(j|t)sx?$/,
      type: 'asset/inline',
    },
    {
      test: /\.svg$/i,
      issuer: /\.s?css$/i,
      type: 'asset/resource',
      generator: {
        filename: 'fonts/[name][ext]',
      },
    },
  ];
}

/**
 * Rule for importing .md files as raw strings.
 */
export function createMarkdownRule() {
  return {
    test: /\.md$/i,
    type: 'asset/source',
  };
}

/**
 * Collects all shared rules into a single array for standalone Webpack configs.
 */
export function getSharedModuleRules(options = {}) {
  return [
    createHtmlRule(options.html),
    createScssRule(options.scss),
    ...createAssetRules(),
    createMarkdownRule(),
  ];
}

/**
 * Externalized webpackFinal handler for Storybook (.storybook/main.js).
 */
export function createStorybookWebpackFinal(options = {}) {
  return async (config) => {
    config.module = config.module || {};
    config.module.rules = config.module.rules || [];

    // Exclude Storybook's default font/svg asset rule from catching our icon-library fonts
    config.module.rules = config.module.rules.map((rule) => {
      if (
        rule &&
        typeof rule === 'object' &&
        rule.test instanceof RegExp &&
        (rule.test.test('.woff2') || rule.test.test('.svg'))
      ) {
        return {
          ...rule,
          exclude: [
            ...(Array.isArray(rule.exclude)
              ? rule.exclude
              : rule.exclude
                ? [rule.exclude]
                : []),
            defaultSrcDir,
          ],
        };
      }
      return rule;
    });

    config.module.rules.push(...getSharedModuleRules(options));

    const sharedResolve = createSharedResolve(options.resolve);
    config.resolve = {
      ...config.resolve,
      alias: {
        ...config.resolve?.alias,
        ...sharedResolve.alias,
      },
      extensions: Array.from(
        new Set([...(config.resolve?.extensions || []), ...sharedResolve.extensions])
      ),
    };

    return config;
  };
}

// Default export for standalone Webpack CLI builds
export default {
  resolve: createSharedResolve(),
  module: {
    rules: getSharedModuleRules(),
  },
};
