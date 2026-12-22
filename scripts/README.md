# Scripts (`scripts`)

Build, scaffolding, icon optimization, schema validation, and Divi module generation scripts for the **CAWebPublishing Design System**.

## Quick Links

- [Directory Structure](#directory-structure)
- [Attributes Schema (`generate-attributes-schema.js`)](#attributes-schema-generate-attributes-schemajs)
- [Icon Library Scripts (`scripts/icons/`)](#icon-library-scripts-scriptsicons)
- [Divi Module Generator (`storybook-to-divi.js` & `scripts/divi/`)](#divi-module-generator-storybook-to-divijs--scriptsdivi)
- [Component Scaffolding (`create-component.js`)](#component-scaffolding-create-componentjs)

## Directory Structure

```text
scripts/
├── create-component.js             # Scaffolds new design system component files
├── generate-attributes-schema.js   # Generates & validates schemas/attributes.schema.json
├── storybook-to-divi.js            # CLI entry point for generating Divi modules
├── divi/
│   ├── README.md                   # Divi generator usage & architecture docs
│   ├── attribute-mapper.js         # Maps attributes.json definitions to Divi fields
│   ├── jsx-helpers.js              # JSX parsing & transformation helpers
│   ├── php-renderer.js             # Renders PHP module files from .tpl templates
│   ├── settings-builder.js         # Builds Divi module settings configuration
│   ├── utils.js                    # Shared Divi generator utilities
│   └── templates/
│       ├── BaseModule.php.tpl
│       ├── ExtractedPropsTrait.php.tpl
│       ├── Module.php.tpl
│       ├── ModuleClassnamesTrait.php.tpl
│       ├── ModuleScriptDataTrait.php.tpl
│       ├── ModuleStylesTrait.php.tpl
│       └── Modules.php.tpl
└── icons/
    ├── clean-icons.js              # Cleans icon font assets
    ├── optimize-svg.js             # Entity-safe SVGO runner for CaGov.svg
    └── svgo.config.js              # SVGO config preserving <font> and <glyph> nodes
```

[Back to top](#scripts-scripts)

## Attributes Schema (`generate-attributes-schema.js`)

Scans `src/components/**/attributes.json` and `src/semantics/**/attributes.json` and writes `schemas/attributes.schema.json` (JSON Schema Draft 2020-12).

```bash
npm run schema:attributes
npm run schema:attributes:check
```

- **Default mode (`npm run schema:attributes`):** Regenerates `schemas/attributes.schema.json` and validates all discovered `attributes.json` files (exits with code `1` if any attribute file fails validation).
- **Check mode (`npm run schema:attributes:check`):** Passes `--check` to verify without rewriting files, exiting with code `1` on schema drift or rule errors:
  - Required non-empty `label` and valid `type` (`string`, `number`, `boolean`, `array`, `object`).
  - `labels` requiring an `options` array.
  - `if` specifying `arg` plus a single operator from `eq`, `neq`, `truthy`, `exists`, or `includes`.
  - `validation` containing only allowed keys (`type`, `domain`, `allowRelative`, `required`, `itemField`), valid `validation.type` (`url`, `email`, `any`), boolean flags, non-empty `domain`, and `itemField` restricted to `type: "array"`.

[Back to top](#scripts-scripts)

## Icon Library Scripts (`scripts/icons/`)

Maintains the `CaGov` icon font assets under `src/icon-library/fonts/`:

```bash
npm run clean:icons
npm run optimize:svg
```

- **`clean-icons.js`** — Runs icon asset cleanup (`node scripts/icons/clean-icons.js`).
- **`optimize-svg.js`** — Runs against `src/icon-library/fonts/CaGov.svg`. Masks `&#x...;` and `&#...;` XML character entities as `__HEX_<hex>__` and `__DEC_<dec>__` before calling SVGO `optimize()` and restores them afterward, avoiding SVGO's 500-entity parser limit without converting entities into literal UTF-8 characters.
- **`svgo.config.js`** — Omits `preset-default` so `<font>` and `<glyph>` nodes remain intact, copies `glyph-name` onto `data-tags`, and sorts attributes.

[Back to top](#scripts-scripts)

## Divi Module Generator (`storybook-to-divi.js` & `scripts/divi/`)

Converts Storybook component metadata into PHP Divi modules using the helpers in `scripts/divi/` and templates in `scripts/divi/templates/`. See [`scripts/divi/README.md`](divi/README.md) for CLI flags and output details.

- **Helpers:** `attribute-mapper.js`, `jsx-helpers.js`, `php-renderer.js`, `settings-builder.js`, and `utils.js`.
- **Templates:** `BaseModule.php.tpl`, `ExtractedPropsTrait.php.tpl`, `Module.php.tpl`, `ModuleClassnamesTrait.php.tpl`, `ModuleScriptDataTrait.php.tpl`, `ModuleStylesTrait.php.tpl`, and `Modules.php.tpl`.

[Back to top](#scripts-scripts)

## Component Scaffolding (`create-component.js`)

Scaffolds a new component or semantic partial under `src/<relative-src-folder>/<slug>/` and exits with code `1` if the target directory already exists.

```bash
npm run create:component -- <component-name> [relative-src-folder] [--no-story]
npm run create:component -- navigation semantics/header --no-story
```

- **Arguments & flags:**
  - `<component-name>` — Normalized to a lowercase kebab-case directory/file `slug` and a PascalCase component name (`pascalName`).
  - `[relative-src-folder]` — Optional path under `src/` (defaults to `components`; values starting with `semantics` place the story under `Semantics/<PascalName>` instead of `Components/<PascalName>`).
  - `--no-story` — Skips generating `<slug>.stories.jsx` and omits it from the generated `README.md` file list.
- **Generated files:**
  - `default-attributes.json` — Seeded with `{ "className": "" }`.
  - `attributes.json` — Seeded with `className` (`label: "Custom CSS Class"`, `type: "string"`, `category: <PascalName>`).
  - `<slug>.jsx` — Functional React component importing `./default-attributes.json` and `./styles.scss`, merging `slug` and `className`.
  - `<slug>.html` — Static wrapper markup (`<div class="<slug>">`).
  - `<slug>.stories.jsx` — Created unless `--no-story` is passed; computes the relative import depth back to `.storybook/utils/buildArgTypes` automatically.
  - `styles.scss` — Imports `'bootstrap/core'` with `scss-docs-start` / `scss-docs-end` markers.
  - `README.md` — Lists the generated files for the new directory.

[Back to top](#scripts-scripts)
