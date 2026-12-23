# Changelog

Notable updates for `@caweb/design-system` follow [Keep a Changelog](https://keepachangelog.com "Keep a Changelog 1.1.0") and [Semantic Versioning](https://semver.org "Semantic Versioning 2.0.0").

## [Unreleased]

### Added
- Repository-wide GitHub Copilot instructions for Sass, Storybook validation, builds, and changelog conventions.
- `Panel` component scaffold under `src/components/panel/` with its stylesheet wired into the main entry [0.1.11].
- Env-driven Storybook dev launcher (`scripts/start-storybook.js`) reading `SB_DEV_PORT` and `SB_DEV_HOST` from `.env` and `.env.local` while setting `CI: 'true'` and `BROWSER: 'none'` (filtering out the legacy `--no-open` flag removed in Storybook 11).
- Config-driven Attribute Builder panel (`.storybook/addons/attribute-builder/`) supporting create, edit, root `attrs` editing (`ROOT_ATTRS_KEY`), `↑` / `↓` reorder, delete, live output preview (`attributes.json` / `default-attributes.json`), live tab count pill, boolean `role="switch"` default toggle, and schema regeneration, emitting `caweb/attributes/loaded` and `caweb/attributes/updated` [0.1.11].
- Element Builder panel (`.storybook/addons/element-builder/`) with externalized `styles.js`, nested node editing, sibling reordering, dynamic tag binding (`tagBind`), collapsible `htmlAttrs` editing with `{{attrKey}}` interpolation and reserved-attribute validation, two-way Controls sync via `useArgs()`, `.html` / `.jsx` output previews, and unsaved channel live preview via `livePreviewDecorator.jsx` [0.1.11].
- Resizable Split View addon (`.storybook/addons/panel-split/index.jsx`) opened from the right-click context menu on any panel tab (`hidden` until opened, dismissible via `×`, persisted in `sessionStorage`).
- Dev-server middleware (`.storybook/middleware.js`, `.storybook/utils/attributesApi.js`, and `.storybook/utils/elementsApi.js`) exposing `/__caweb/attributes`, `/__caweb/elements`, and `/__caweb/schema` under `src/components` and `src/semantics` with `Cache-Control: no-store` headers and `attributeKeys` returned on element endpoints [0.1.11].
- Schema guide (`schemas/README.md`) covering root and per-attribute `attrs`, ArgTypes fields, `if` rules, `validation` rules, and `divi` settings [0.1.11].
- Live link validation rules (`validation` objects in `attributes.json`), Controls priority sorting with `\u200B` prefixes, and `#b3261e` invalid-row highlighting [0.1.11].
- Dual dev/prod Webpack build outputting expanded and minified bundles into `build/`, stripping empty scheme scripts and license sidecars, and copying raster images [0.1.11].
- Layout, override, search, breadcrumb, and expanded card SCSS modules organized with `scss-docs` blocks, plus repo docs and `.gitignore` [0.1.11].

### Changed
- Added Storybook-style panel tabs to popout windows, docking whichever panel is selected.
- Added a shared popout button beside Storybook's panel docking control for the selected panel, including Split View.
- Added a temporary instruction not to modify files in `src/components/`.
- Consolidated Element Builder's story-argument listener into its addon entry.
- Moved JavaScript tests into the root `tests/` directory.
- Element Builder static class names support `{{attrKey}}` interpolation in previews and generated JSX.
- Element Builder supports conditional element visibility in live and generated JSX previews.
- Panel's default story supplies the `buttonLinkText` control value used by inner-text interpolation.
- Element Builder resends active drafts when the Storybook preview iframe reloads.
- Element Builder supports `{{attrKey}}` interpolation in inner text and bound-text fallbacks.
- Element Builder omits `data-bind` and `data-tag-bind` from HTML output while retaining content and tag bindings in `elements.json` and generated JSX.
- Element Builder provides an Add Class editor for static classes and conditional rules, with example placeholders, an operator selector, and a separate attribute binding for each rule. Conditional class names support `{{value}}` without a separate output-type selector.
- Element Builder now links the `attrs.classnames` editor to the conditional rules documentation.
- Element Builder classnames editing now supports static classes and JSON conditional rule objects, preserving mixed rules in load/save flows and validating rule syntax.
- Support conditional class-name rules in attribute metadata, Storybook builders and previews, and Divi output.
- Extended `scripts/generate-attributes-schema.js` and `.storybook/utils/attributesApi.js` for `attrs` (`classnames`, `id`, `style`), `divi.type`, `divi.group`, `divi.d4` (`string`, `string[]`, or `{ name, expand }`), `name`, optional `type`, and object or `false` `control` values, with `sortAndRenumberAttributes()` keeping root `attrs` pinned first and regular keys ordered and numbered `1..N` across `POST`, `PUT`, and `DELETE` [0.1.11].
- Externalized `controlToDiviType` into `.storybook/addons/attribute-builder/builder.json` and `layout` (`wideBreakpoint`, `treeWidth`, `selectedWidth`) plus `commonHtmlAttrs` into `.storybook/addons/element-builder/builder.json`.
- Updated `.storybook/addons/attribute-builder/builder.json` and `formModel.js` to use generic `attrs` placeholders (`component`, `component-default`, `component-id`), default new attributes' `priority` to the next 1-based index, nest `{ type, labels }` inside `control` with top-level `options`, and switch `defaultValueText` to the boolean toggle only when `control` is `boolean` [0.1.11].
- Updated `.storybook/addons/element-builder/index.jsx` to preserve spaces while typing via `classnamesDraft`, place action buttons in the top bar alongside Attribute Builder, stack panes vertically when side-docked, and lay out **Element Tree**, **Selected Element**, and flex-growing **Generated Output Preview** on a single non-wrapping row when bottom-docked.
- Updated `.storybook/utils/buildArgTypes.js` to ignore root `attrs`, read `label ?? name`, and preserve object and `false` `control` configs [0.1.11].
- Updated `.storybook/manager.js`, `.storybook/middleware.js`, and `.storybook/preview.js` to register Attribute Builder, Element Builder, and Split View, attach `registerElementsMiddleware`, include `elementBuilderPreviewDecorator`, and size single- and multi-category Controls tables to full width [0.1.11].
- Switched `.storybook/main.js` to lazy-import `../webpack.config.js` inside `webpackFinal` [0.1.11].
- Added `normalizeToggleValue()` in `scripts/divi/attribute-mapper.js` so boolean toggles export as `"on"` / `"off"` [0.1.11].
- Simplified `scripts/create-component.js` to use `applyPriorityOrder` and skip `conversion-outline.json` output [0.1.11].
- Updated `package.json` metadata, exports, and build scripts for `0.1.0`, and removed tracked `.DS_Store` files [0.1.11].

### Fixed
- Keep unsaved Element Builder changes in the Storybook live preview when multiple builder panels are mounted.
- Render extra HTML attributes on elements in the live preview.
- Preserve Storybook panel styles in popout windows, including styles generated after switching split panes.
- Initialize Element Builder interpolation when Storybook prepares a story after the builder mounts.
- Element Builder output previews update when Controls change in Split View.
- Let Element Builder conditional class rules use a selected attribute independently of text binding, and prevent saving invalid classname drafts.
- Apply the default card class for the custom card layout.
- Keep the global footer at the bottom of short pages with a viewport-height flex layout, while allowing long pages to scroll naturally.

### Removed
- Removed `divi.d4.aliases` support from `scripts/generate-attributes-schema.js`, `.storybook/utils/attributesApi.js`, `.storybook/addons/attribute-builder/` (`builder.json`, `formModel.js`, `sections.jsx`), and `scripts/divi/attribute-mapper.js` [0.1.11].

