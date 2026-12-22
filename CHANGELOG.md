# Changelog

All notable changes to `@caweb/design-system` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com),
and this project adheres to [Semantic Versioning](https://semver.org).

## [Unreleased]

## [0.1.0] - 2026-12-22

### Added
- Added the `Panel` component scaffold under `src/components/panel/` and registered its stylesheet in the global entry point.
- Storybook **Attribute Builder** manager addon under `.storybook/addons/attribute-builder/` (`index.jsx`, `sections.jsx`, `formModel.js`, `styles.js`, `builder.json`, and `README.md`) for creating, editing, reordering (`↑` / `↓`), deleting, and validating `attributes.json` and `default-attributes.json` entries, plus triggering schema regeneration.
- Storybook dev-server middleware (`.storybook/middleware.js` and `.storybook/utils/attributesApi.js`) exposing `GET`, `POST`, `PUT`, and `DELETE` on `/__caweb/attributes` and `POST /__caweb/schema` scoped to `src/components` and `src/semantics`.
- Attribute schema reference (`schemas/README.md`) covering top-level and per-attribute `attrs` (`classnames`, `id`, `style`), Storybook ArgTypes keys, `if` rules, `validation` rules, and `divi` mappings (`type`, `group`, `d4`).
- **Declarative attribute validation:** Added `validation` rule definitions (`type`, `domain`, `allowRelative`, `required`, and `itemField`) to `src/semantics/footer/attributes.json`, forwarded them in `.storybook/utils/buildArgTypes.js`, and validated them inside `scripts/generate-attributes-schema.js` (`schemas/attributes.schema.json` and `--check`).
- **Storybook Controls ordering and live validation:**
  - Cached sorted `argTypes` by `context.id` inside `argTypesEnhancers` (`.storybook/preview.js`) with `sort: 'none'` and dispatched live `validateHref` errors to the manager frame via `window.parent.__CAWEB_CONTROL_ERRORS__` and `caweb:control-errors`.
  - Added a `MutationObserver` in `.storybook/manager.js` applying CSS Flexbox `order` (`priority * 1000 + rowIndex`) without reparenting React DOM nodes, full-width table layout rules, normalized label matching, and 4-sided `#b3261e` cell borders with inline error messages.
- **Dual Webpack build (`webpack.config.js`):**
  - Added development and production build configs emitting unminified (`.js` / `.css` with source maps and expanded Sass) and minified (`.min.js` / `.min.css` with comments stripped via `TerserPlugin` and `CssMinimizerPlugin`) outputs into `build/`.
  - Added `RemoveEmptySchemeScriptsPlugin` to strip empty `build/colorschemes/*.js` stubs and `*.LICENSE.txt` sidecar assets, plus raster image handling (`build/images/[name][ext]`) in `createAssetRules()`.
- **Stylesheets and `scss-docs` markers:**
  - Added `src/styles/_layout.scss` (`#page-container .container > .row` spacing, `.page-title`, and `.page-date`).
  - Added `src/styles/_overrides.scss` (`.pagination { display: block; }`).
  - Added `src/semantics/header/search/styles.scss` (header `.search-container` and `body.page-template-searchpage` layout) and `src/components/breadcrumbs/styles.scss`.
  - Expanded `src/components/card/styles.scss` with header alignment (`.center`, `.right`), `.options`, `.card-none`, `.card-standout` (including `.highlight`), `.card-overstated`, and `.card-understated` styles while keeping `margin-bottom: 0`.
  - Organized `src/styles/index.scss` and `src/semantics/header/styles.scss` with `scss-docs-start` / `scss-docs-end` blocks rolling up base layers, semantic partials, and component styles into every compiled color scheme.
- **Documentation and repository config:** Added root `README.md`, `.storybook/README.md`, `scripts/README.md`, `src/utils/README.md` (covering `HtmlInclude.jsx` and `validation.js` with jump links and back-to-top links), updated `src/semantics/footer/README.md`, and added `.gitignore`.

### Changed
- Updated `scripts/generate-attributes-schema.js` and `.storybook/utils/attributesApi.js` to validate top-level and per-attribute `attrs` (`classnames` strings or `{ when | notWhen, template | class }` rule objects, `id`, and `style`), `divi.type`, `divi.group`, `divi.d4` (`string`, `string[]`, or `{ name, aliases, expand }`), `name` alongside `label`, optional `type`, and object/`false` `control` definitions.
- Updated `.storybook/utils/buildArgTypes.js` to skip reserved root `attrs`, fall back from `label` to `name`, and pass through object and `false` `control` configurations.
- Updated `.storybook/manager.js` to load `./addons/attribute-builder/index.jsx` and apply full-width fixed-layout table styling across single-category and multi-category Controls tables while keeping `\u200B` priority ordering and invalid-control highlighting.
- Updated `.storybook/main.js` to dynamically import `../webpack.config.js` inside `webpackFinal` so Storybook's manager/config bundler does not crawl native `.node` dependencies.
- Updated `scripts/divi/attribute-mapper.js` with `normalizeToggleValue()` so boolean `true` / `false` (and string `"true"` / `"false"`) normalize to `"on"` / `"off"` for `toggle` controls.
- Updated `scripts/create-component.js` to generate stories using `applyPriorityOrder(buildArgTypes(...), buildArgs(...))` with a seeded `className` description and omit `conversion-outline.json` generation.
- Updated `package.json` with version `0.1.0`, `main`/`module`, `files` (`["build", "schemas"]`), subpath `exports` for `build/` and `schemas/`, and aligned `"build"`, `"build:prod"`, and `"build:dev"` (`webpack build --mode development`) scripts.
- Untracked committed `.DS_Store` files from Git.
