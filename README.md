# CAWebPublishing Design System

UI components, semantic layout partials, icon font assets, Bootstrap-backed styles, color schemes, Storybook tooling, and Divi module generators for the **CAWebPublishing Design System** [0.1.12].

## Quick Links

- [Repository Structure](#repository-structure)
- [Components & Semantics](#components--semantics)
- [Styles & Color Schemes](#styles--color-schemes)
- [Icon Library](#icon-library)
- [Utilities & Validation](#utilities--validation)
- [Storybook Configuration](#storybook-configuration)
- [Scripts & Schema Checks](#scripts--schema-checks)

## Repository Structure

```text
design-system/
├── .storybook/                 # Storybook config, Controls priority sorting, builders & split view
├── schemas/
│   └── attributes.schema.json  # Generated JSON Schema for all attributes.json files
├── scripts/
│   ├── create-component.js     # Component scaffold script
│   ├── generate-attributes-schema.js # Schema generator & --check validator
│   ├── start-storybook.js      # Env-driven Storybook dev launcher (.env / .env.local)
│   ├── storybook-to-divi.js    # Storybook-to-Divi module generator
│   ├── divi/                   # Divi mappers, PHP renderer & .php.tpl templates
│   └── icons/                  # Icon font cleanup & SVGO optimization scripts
├── src/
│   ├── assets/                 # Shared static assets
│   ├── components/             # Reusable UI components (card, breadcrumbs, panel)
│   ├── icon-library/           # CaGov icon font files, selection.json & Storybook browser
│   ├── scripts/                # Runtime entry scripts (index.js)
│   ├── semantics/              # Global page chrome (header & footer)
│   ├── styles/                 # Bootstrap core, dark theme, fonts & 12 color schemes
│   └── utils/                  # HtmlInclude.jsx & validation.js
├── storybook-assets/           # Static assets for Storybook
├── storybook-pages/            # Page-level Storybook examples
├── jsconfig.json               # Path aliases (./src/*, ./src/components/*)
├── package.json                # Package metadata & npm scripts
└── webpack.config.js           # Bundler configuration
```

## Components & Semantics

Each component and semantic region pairs React/JSX markup, a static `.html` include partial, SCSS styles, `default-attributes.json`, and an `attributes.json` file driving Storybook Controls and validation [0.1.12]:

- **Components (`src/components/`)** [0.1.12]
  - [`card`](src/components/card/README.md) — `card.jsx`, `card.html`, `card.stories.jsx`, `styles.scss`, `attributes.json`, and `default-attributes.json` [0.1.12].
  - [`panel`](src/components/panel/README.md) — `panel.jsx`, `panel.html`, `panel.stories.jsx`, `styles.scss`, `attributes.json`, and `default-attributes.json` [0.1.12].
- **Semantics (`src/semantics/`)** [0.1.12]
  - [`header`](src/semantics/header/README.md) — `header.jsx`, `header.html`, `header.stories.jsx`, `styles.scss`, and nested partials under `branding/`, `mobile-controls/`, `navigation/`, and `utility-header/` (`branding`, `navigation`, and `utility-header` each ship their own `attributes.json` and `default-attributes.json`) [0.1.12].
  - [`footer`](src/semantics/footer/README.md) — `footer.jsx`, `footer.html`, `footer.stories.jsx`, `styles.scss`, `social-platforms.json`, `attributes.json`, `default-attributes.json`, and `controls/` (`_mobile-controls.scss`, `_return-top.scss`, `return-top.js`) [0.1.12].

[Back to top](#cawebpublishing-design-system)

## Styles & Color Schemes

Style architecture lives under [`src/styles/`](src/styles/README.md) [0.1.12]:

- **Entry & typography:** `src/styles/index.scss`, `src/styles/_type.scss`, and `src/styles/google-fonts.scss` [0.1.12].
- **Bootstrap layer:** [`src/styles/bootstrap/`](src/styles/bootstrap/README.md) (`index.scss`, `_core.scss`, `_variables.scss`, `_variables-dark.scss`, and `utils/_maps.scss`, `_mixins.scss`, `_utilities.scss`) [0.1.12].
- **Dark theme:** `src/styles/theme/_dark.scss` [0.1.12].
- **Color schemes (`src/styles/colorschemes/`):** `delta`, `eureka`, `mono`, `oceanside`, `orangecounty`, `pasorobles`, `sacramento`, `santabarbara`, `santacruz`, `shasta`, `sierra`, and `trinity` (`.scss`) [0.1.12].

[Back to top](#cawebpublishing-design-system)

## Icon Library

`src/icon-library/` ships the `CaGov` font family (`CaGov.eot`, `CaGov.svg`, `CaGov.ttf`, `CaGov.woff`), `selection.json`, `style.css` (using relative `url('fonts/CaGov...')` paths so Webpack and `build/index.css` resolve cleanly), and `IconLibrary.stories.jsx` (`Typography/Icon Library`) with live search, size/color controls, and one-click copy [0.1.12].

```bash
npm run clean:icons
npm run optimize:svg
```

- `scripts/icons/clean-icons.js` — Cleans icon font assets [0.1.12].
- `scripts/icons/optimize-svg.js` — Masks XML character entities (`&#x...;` / `&#...;`) before running SVGO and restores them afterward to avoid SVGO's 500-entity parser limit without converting entities into literal UTF-8 characters [0.1.12].
- `scripts/icons/svgo.config.js` — Omits `preset-default` to preserve `<font>` and `<glyph>` elements, copies `glyph-name` to `data-tags`, and sorts attributes [0.1.12].

[Back to top](#cawebpublishing-design-system)

## Utilities & Validation

Documented in [`src/utils/README.md`](src/utils/README.md) [0.1.12]. Import via relative paths inside `src/components/` and `src/semantics/` (for example, `../../utils/validation.js`) so published package builds do not rely on local path aliases [0.1.12]:

- **`src/utils/HtmlInclude.jsx`** — Renders trusted static HTML partials inside a configurable tag (`as`, defaulting to `'div'`) with optional `className` [0.1.12].
- **`src/utils/validation.js`** — Exports `isValidEmail`, `normalizeEmailHref`, `isValidUrl`, `matchesDomain`, and `validateHref` (`{ valid, href, reason? }`), powering both runtime link checks and Storybook's declarative `validation` rules in `attributes.json` [0.1.12].

[Back to top](#cawebpublishing-design-system)

## Storybook Configuration

- **`scripts/start-storybook.js`** — Launches `storybook dev` via `npm run storybook`, loading `SB_DEV_PORT` (default `6006`) and `SB_DEV_HOST` from `.env` and `.env.local` with `CI: 'true'` and `BROWSER: 'none'` so restarts never open duplicate tabs.
- **`.storybook/main.js`** — Storybook configuration entry [0.1.12].
- **`.storybook/addons/attribute-builder/`** — Config-driven panel (`builder.json`, `styles.js`, `formModel.js`, `sections.jsx`, `index.jsx`; see [`.storybook/addons/attribute-builder/README.md`](.storybook/addons/attribute-builder/README.md)) supporting regular and root `attrs` editing, `controlToDiviType` auto-mapping, live count badge, boolean toggle defaults, `1..N` priority sorting, and live JSON previews.
- **`.storybook/addons/element-builder/`** — Config-driven DOM tree and live preview editor (`builder.json`, `styles.js`, `treeModel.js`, `livePreviewDecorator.jsx`, `index.jsx`; see [`.storybook/addons/element-builder/README.md`](.storybook/addons/element-builder/README.md)) with responsive side-docked and bottom-docked layouts.
- **`.storybook/addons/panel-split/index.jsx`** — Right-click context menu on panel tabs to open two panels side by side in a resizable **Split View** tab.
- **`.storybook/utils/buildArgTypes.js`** — Exports `applyPriorityOrder`, `buildArgTypes`, and `buildArgs`; encodes category priorities with invisible leading `\u200B` prefixes, maps `{ arg, includes }` conditions onto `__<arg>_includes_<value>` boolean mirror keys, and forwards `validation` rules [0.1.12].
- **`.storybook/preview.js`** — Loads global header/footer/base styles, syncs `__*_includes_*` mirror args, stashes sorted `argTypes` by `context.id` in `argTypesEnhancers` (with `sort: 'none'`), and dispatches live `validateHref` errors to the manager window [0.1.12].
- **`.storybook/manager.js`** — Registers all custom builder addons, keeps Controls category groups ordered via CSS flex `order` (`priority * 1000 + rowIndex`) without breaking React collapse/expand state, maintains full-width table layout, and highlights invalid control rows with `#b3261e` cell borders and inline messages [0.1.12].

[Back to top](#cawebpublishing-design-system)

## Scripts & Schema Checks

### Attributes Schema (`schemas/attributes.schema.json`)

Scans `src/components/**/attributes.json` and `src/semantics/**/attributes.json` [0.1.12]:

```bash
npm run schema:attributes
npm run schema:attributes:check
```

`--check` validates required `label` and `type` fields, `labels` requiring `options`, `if` operator structure, `validation` rule shape (`type`, `domain`, `allowRelative`, `required`, and `itemField` requiring `type: "array"`), and schema file drift (exiting with status `1` on failure) [0.1.12].

### Divi Module Generator (`scripts/storybook-to-divi.js`)

See [`scripts/divi/README.md`](scripts/divi/README.md) for usage details [0.1.12]. Supporting modules live under `scripts/divi/` [0.1.12]:

- `attribute-mapper.js`, `jsx-helpers.js`, `php-renderer.js`, `settings-builder.js`, and `utils.js` [0.1.12].
- PHP templates in `scripts/divi/templates/`: `BaseModule.php.tpl`, `ExtractedPropsTrait.php.tpl`, `Module.php.tpl`, `ModuleClassnamesTrait.php.tpl`, `ModuleScriptDataTrait.php.tpl`, `ModuleStylesTrait.php.tpl`, and `Modules.php.tpl` [0.1.12].

[Back to top](#cawebpublishing-design-system)
