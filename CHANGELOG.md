# Changelog

Notable updates for `@caweb/design-system` follow [Keep a Changelog](https://keepachangelog.com "Keep a Changelog 1.1.0") and [Semantic Versioning](https://semver.org "Semantic Versioning 2.0.0").

## [Unreleased]

## [0.1.0] - 2026-12-22

### Added
- `Panel` component scaffold under `src/components/panel/` with its stylesheet wired into the main entry.
- Config-driven Attribute Builder panel (`.storybook/addons/attribute-builder/`) supporting create, edit, `↑` / `↓` reorder, delete, and schema regeneration, emitting `caweb/attributes/updated` on attribute changes.
- Element Builder panel (`.storybook/addons/element-builder/`) with nested node editing, sibling reordering, dynamic tag binding (`tagBind` / `data-tag-bind`), collapsible `htmlAttrs` editing with `{{attrKey}}` interpolation and reserved-attribute validation, two-way Controls sync via `useArgs()`, `.html` / `.jsx` output previews, and unsaved channel live preview via `livePreviewDecorator.jsx`.
- Dev-server middleware (`.storybook/middleware.js`, `.storybook/utils/attributesApi.js`, and `.storybook/utils/elementsApi.js`) exposing `/__caweb/attributes`, `/__caweb/elements`, and `/__caweb/schema` under `src/components` and `src/semantics` with `Cache-Control: no-store` headers and `attributeKeys` returned on element endpoints.
- Schema guide (`schemas/README.md`) covering root and per-attribute `attrs`, ArgTypes fields, `if` rules, `validation` rules, and `divi` settings.
- Live link validation rules (`validation` objects in `attributes.json`), Controls priority sorting with `\u200B` prefixes, and `#b3261e` invalid-row highlighting.
- Dual dev/prod Webpack build outputting expanded and minified bundles into `build/`, stripping empty scheme scripts and license sidecars, and copying raster images.
- Layout, override, search, breadcrumb, and expanded card SCSS modules organized with `scss-docs` blocks, plus repo docs and `.gitignore`.

### Changed
- Extended `scripts/generate-attributes-schema.js` and `.storybook/utils/attributesApi.js` for `attrs` (`classnames` as `string | string[]`, `id`, `style`), `divi.type`, `divi.group`, `divi.d4` (`string`, `string[]`, or `{ name, expand }`), `name`, optional `type`, and object or `false` `control` values.
- Updated `.storybook/addons/attribute-builder/builder.json` and `formModel.js` to use generic `attrs` placeholders (`component`, `component-default`, `component-id`) and treat `attrs.classnames` strictly as plain class strings (`string | string[]`).
- Updated `.storybook/utils/buildArgTypes.js` to ignore root `attrs`, read `label ?? name`, and preserve object and `false` `control` configs.
- Updated `.storybook/manager.js`, `.storybook/middleware.js`, and `.storybook/preview.js` to register both builder addons, attach `registerElementsMiddleware`, include `elementBuilderPreviewDecorator`, and size single- and multi-category Controls tables to full width.
- Switched `.storybook/main.js` to lazy-import `../webpack.config.js` inside `webpackFinal`.
- Added `normalizeToggleValue()` in `scripts/divi/attribute-mapper.js` so boolean toggles export as `"on"` / `"off"`.
- Simplified `scripts/create-component.js` to use `applyPriorityOrder` and skip `conversion-outline.json` output.
- Updated `package.json` metadata, exports, and build scripts for `0.1.0`, and removed tracked `.DS_Store` files.

### Removed
- Removed `divi.d4.aliases` support from `scripts/generate-attributes-schema.js`, `.storybook/utils/attributesApi.js`, `.storybook/addons/attribute-builder/` (`builder.json`, `formModel.js`, `sections.jsx`), and `scripts/divi/attribute-mapper.js`.
- Removed JSON rule objects from `attrs.classnames` across `scripts/generate-attributes-schema.js`, `.storybook/utils/attributesApi.js`, `.storybook/addons/attribute-builder/formModel.js`, `.storybook/utils/elementsApi.js`, `.storybook/addons/element-builder/treeModel.js`, and `.storybook/addons/element-builder/livePreviewDecorator.jsx`.
