# Storybook Configuration (`.storybook`)

Storybook setup for the **CAWebPublishing Design System**, covering category priority sorting, `{ arg, includes }` conditional controls, global page-chrome styles, live `attributes.json` validation highlighting in the Controls panel, and the configurable Attribute Builder manager addon.

## Quick Links

- [Directory Structure](#directory-structure)
- [`main.js` & `middleware.js`](#mainjs--middlewarejs)
- [`utils/buildArgTypes.js`](#utilsbuildargtypesjs)
- [`utils/attributesApi.js`](#utilsattributesapijs)
- [`addons/attribute-builder/`](#addonsattribute-builder)
- [`preview.js`](#previewjs)
- [`manager.js`](#managerjs)
- [Adding Controls for a Component](#adding-controls-for-a-component)

## Directory Structure

```text
.storybook/
├── main.js                     # Storybook framework, addons & lazy Webpack config loader
├── manager.js                  # Manager UI registration, priority order, table layout & error highlights
├── middleware.js               # Mounts /__caweb/* dev-server endpoints on Storybook's router
├── preview.js                  # Global styles, mirror-arg sync, argTypes sorting & validation dispatch
├── addons/
│   └── attribute-builder/
│       ├── README.md           # Documentation for builder.json options
│       ├── builder.json        # Panel metadata, section toggles, field order, labels & options
│       ├── formModel.js        # Form state mapping, smart parsing & payload serialization
│       ├── index.jsx           # Addon registration, load/save/reorder (↑ / ↓) & delete controls
│       ├── sections.jsx        # Section fieldsets, inline docs links & dynamic <select> rendering
│       └── styles.js           # Full-width scrollable grid, fieldset & input styles
└── utils/
    ├── attributesApi.js        # Dev-only CRUD, reordering & schema validation handlers
    └── buildArgTypes.js        # Priority ordering, \u200B category prefixes & argTypes/args builders
```

[Back to top](#storybook-configuration-storybook)

## `main.js` & `middleware.js`

- **`main.js`:** Configures `@storybook/react-webpack5`, story globs, addons, and `staticDirs`, and dynamically imports `../webpack.config.js` inside `webpackFinal` so Storybook's config bundler does not crawl native `.node` binaries.
- **`middleware.js`:** Exports `expressMiddleware(router)` and passes Storybook's dev-server router to `registerAttributesMiddleware(router)` from `./utils/attributesApi.js`.

Changes to `main.js`, `manager.js`, `middleware.js`, `utils/attributesApi.js`, or files under `addons/attribute-builder/` require restarting Storybook and hard-refreshing the browser tab (`Cmd+Shift+R` / `Ctrl+Shift+R`).

[Back to top](#storybook-configuration-storybook)

## `utils/buildArgTypes.js`

Transforms component `attributes.json` and `default-attributes.json` files into Storybook `argTypes` and `args`.

### Exports

| Export | Purpose |
| :--- | :--- |
| `applyPriorityOrder(rawArgTypes, rawArgs = {})` | Returns `{ argTypes, args }` with object keys stably sorted by numeric `priority` ascending (unset priorities sort last). |
| `buildArgTypes(attributes = {}, defaultAttributes = {})` | Generates `argTypes` with display names (`label ?? name`), descriptions, default value summaries, string/object/`false` control configs, `\u200B` category prefixes, forwarded `validation` rules, and hidden conditional mirror entries. |
| `buildArgs(attributes = {}, defaultAttributes = {})` | Computes initial `args` along with boolean values for generated `__<arg>_includes_<value>` mirror keys, ordered by `priority`. |

### How Category Priority & Conditional Controls Work

- **Reserved root `attrs` key:** `getAttributeEntries` filters out top-level `attrs` so static component root attributes (`classnames`, `id`, `style`) are not rendered as control rows.
- **Invisible category prefixes (`\u200B`):** `buildCategoryPrefixMap` finds the lowest positive numeric `priority` in each `category` and prepends `'\u200B'.repeat(priority)` to `table.category`. Sharing one prefix per category keeps headings clean visually while preventing split headers if controls in the same category use different priorities.
- **Array `includes` conditions:** When an attribute defines `"if": { "arg": "<target>", "includes": "<value>" }`, `buildArgTypes` registers a hidden mirror entry (`__<target>_includes_<value>` with `control: false` and `table: { disable: true }`) and rewrites `if` to `{ arg: mirrorKey, truthy: true }`. Both string entries and object entries with a matching `.platform` property are supported.
- **Forwarded metadata:** Numeric `priority` and declarative `validation` objects (`type`, `domain`, `allowRelative`, `required`, `itemField`) are copied onto each generated `argTypes` entry.

[Back to top](#storybook-configuration-storybook)

## `utils/attributesApi.js`

Registers local dev endpoints restricted to `src/components` and `src/semantics`:

- `GET /__caweb/attributes?componentDir=...` — Loads `attributes.json` and `default-attributes.json`.
- `POST /__caweb/attributes` — Validates and saves an attribute entry (or root `attrs` when `rootAttrs` is sent), supporting `label` or `name`, optional `type`, string/object/`false` `control`, `if`, `validation`, `divi` (`type`, `group`, `d4`), and `attrs` (`classnames`, `id`, `style`).
- `PUT /__caweb/attributes` — Reorders keys across `attributes.json` (pinning root `attrs` first when present) and `default-attributes.json`.
- `DELETE /__caweb/attributes` — Removes an attribute key from both JSON files.
- `POST /__caweb/schema` — Runs `scripts/generate-attributes-schema.js` to regenerate `schemas/attributes.schema.json`.

[Back to top](#storybook-configuration-storybook)

## `addons/attribute-builder/`

Registers the **Attribute Builder** bottom panel tab in Storybook's manager UI. Panel metadata, docs links, section toggles, field placement (`section`), field ordering (`priority` or JSON key order), labels, placeholders, defaults, and `<select>` dropdown options are driven by `builder.json` (see [`addons/attribute-builder/README.md`](addons/attribute-builder/README.md) and [`schemas/README.md`](../schemas/README.md)).

[Back to top](#storybook-configuration-storybook)

## `preview.js`

Configures the story preview iframe:

- **Global styles & scripts:** Imports `@src/styles/index.scss`, `@src/semantics/header/styles.scss` (plus `utility-header`, `branding`, `mobile-controls`, and `navigation` partials), `@src/semantics/footer/styles.scss`, and `@src/scripts/index.js`.
- **Sorting configuration:** Sets `parameters.controls` to `{ expanded: true, sort: 'none' }` and `parameters.docs.controls` to `{ sort: 'none' }` so Storybook does not override key order alphabetically.
- **`argTypesEnhancers`:** Sorts merged `argTypes` by `priority` (falling back to leading `\u200B` count on `table.category`, then `localeCompare`) and caches the sorted map by `context.id` because `argTypes` is not passed on story context inside decorators.
- **Decorators:**
  1. `syncIncludesDecorator` — Watches `args` via `useArgs()` and updates any `__<sourceArg>_includes_<expectedItem>` boolean key when array selections change.
  2. `validationDecorator` — Reads the stashed `argTypes` for `context.id`, validates active `args` against each attribute's `validation` rule using `validateHref` from `@src/utils/validation.js`, writes `{ [controlLabel]: reason }` to `window.parent.__CAWEB_CONTROL_ERRORS__`, and dispatches `caweb:control-errors` on `window.parent`.
  3. Chrome wrapper decorator — Wraps stories with static `header.html` and `footer.html` via `HtmlInclude` unless `parameters.noChrome` is `true`.

[Back to top](#storybook-configuration-storybook)

## `manager.js`

Registers `./addons/attribute-builder/index.jsx` and runs a `MutationObserver` (scheduled via `requestAnimationFrame`) plus a `caweb:control-errors` listener in Storybook's outer manager frame:

- **Controls table detection & full-width layout:** Matches any `<table>` whose `<thead>` contains `Name` and `Control`, then applies `!important` inline styles to `table` (`display: block; width: 100%`), `thead`, the flex-column `tbody`, and every row (`display: table; table-layout: fixed; width: 100%`) so single-category and multi-category Controls tables both span full width.
- **Non-destructive group ordering:** Matches category toggle buttons against `/^(?:Hide|Show)\s+(\u200B+)/` and applies CSS Flexbox `order` (`priority * 1000 + rowIndex`) instead of moving DOM nodes. Keeping React's fiber order intact prevents re-expanded groups from jumping to the bottom.
- **Live invalid-control highlighting:** Normalizes each row's first-cell label text (stripping `\u200B` and collapsing whitespace), matches entries in `window.__CAWEB_CONTROL_ERRORS__`, draws a 4-sided `#b3261e` border across the row's cells with a light red tint, and appends `.caweb-control-error-msg` beneath the row's input. The observer disconnects around DOM updates to avoid feedback loops.

[Back to top](#storybook-configuration-storybook)

## Adding Controls for a Component

1. Add attributes via the **Attribute Builder** tab or edit `src/components/<name>/attributes.json` / `src/semantics/<name>/attributes.json` directly (see [`schemas/README.md`](../schemas/README.md) and [`src/utils/README.md`](../src/utils/README.md) for rule options).
2. Wire `applyPriorityOrder`, `buildArgTypes`, and `buildArgs` from `.storybook/utils/buildArgTypes.js` into the story's default export.
3. Regenerate and verify the attributes schema:

```bash
npm run schema:attributes
npm run schema:attributes:check
```

[Back to top](#storybook-configuration-storybook)
