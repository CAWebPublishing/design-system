# Storybook Configuration (`.storybook`)

Storybook setup for the **CAWebPublishing Design System**, covering category priority sorting, `{ arg, includes }` conditional controls, global page-chrome styles, and live `attributes.json` validation highlighting in the Controls panel.

## Quick Links

- [Directory Structure](#directory-structure)
- [`utils/buildArgTypes.js`](#utilsbuildargtypesjs)
- [`preview.js`](#previewjs)
- [`manager.js`](#managerjs)
- [Adding Controls for a Component](#adding-controls-for-a-component)

## Directory Structure

```text
.storybook/
├── main.js                     # Storybook framework & bundler entry
├── manager.js                  # Manager UI observer for priority order, layout & error highlights
├── preview.js                  # Global styles, mirror-arg sync, argTypes sorting & validation dispatch
└── utils/
    └── buildArgTypes.js        # Priority ordering, \u200B category prefixes & argTypes/args builders
```

[Back to top](#storybook-configuration-storybook)

## `utils/buildArgTypes.js`

Transforms component `attributes.json` and `default-attributes.json` files into Storybook `argTypes` and `args`.

### Exports

| Export | Purpose |
| :--- | :--- |
| `applyPriorityOrder(rawArgTypes, rawArgs = {})` | Returns `{ argTypes, args }` with object keys stably sorted by numeric `priority` ascending (unset priorities sort last). |
| `buildArgTypes(attributes = {}, defaultAttributes = {})` | Generates `argTypes` with descriptions, default value summaries, control types, `\u200B` category prefixes, forwarded `validation` rules, and hidden conditional mirror entries. |
| `buildArgs(attributes = {}, defaultAttributes = {})` | Computes initial `args` along with boolean values for generated `__<arg>_includes_<value>` mirror keys, ordered by `priority`. |

### How Category Priority & Conditional Controls Work

- **Invisible category prefixes (`\u200B`):** `buildCategoryPrefixMap` finds the lowest positive numeric `priority` in each `category` and prepends `'\u200B'.repeat(priority)` to `table.category`. Sharing one prefix per category keeps headings clean visually while preventing split headers if controls in the same category use different priorities.
- **Array `includes` conditions:** When an attribute defines `"if": { "arg": "<target>", "includes": "<value>" }`, `buildArgTypes` registers a hidden mirror entry (`__<target>_includes_<value>` with `control: false` and `table: { disable: true }`) and rewrites `if` to `{ arg: mirrorKey, truthy: true }`. Both string entries and object entries with a matching `.platform` property are supported.
- **Forwarded metadata:** Numeric `priority` and declarative `validation` objects (`type`, `domain`, `allowRelative`, `required`, `itemField`) are copied onto each generated `argTypes` entry.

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

Runs in Storybook's outer manager frame using a `MutationObserver` (scheduled via `requestAnimationFrame`) and a `caweb:control-errors` listener:

- **Non-destructive group ordering:** Matches category toggle buttons against `/^(?:Hide|Show)\s+(\u200B+)/`, climbs to the shared parent container, and applies CSS Flexbox `order` (`priority * 1000 + rowIndex`) instead of moving DOM nodes. Keeping React's fiber order intact prevents re-expanded groups from jumping to the bottom.
- **Full-width table layout:** Applies `!important` inline styles to `table` (`display: block; width: 100%`), `thead`, the flex-column `tbody`/parent, and individual rows (`display: table; table-layout: fixed; width: 100%` for `TBODY` children) so columns span the Controls panel.
- **Live invalid-control highlighting:** Normalizes each row's first-cell label text (stripping `\u200B` and collapsing whitespace), matches entries in `window.__CAWEB_CONTROL_ERRORS__`, draws a 4-sided `#b3261e` border across the row's cells with a light red tint, and appends `.caweb-control-error-msg` beneath the row's input. The observer disconnects around DOM updates to avoid feedback loops.

[Back to top](#storybook-configuration-storybook)

## Adding Controls for a Component

1. Define attributes with `label`, `type`, optional `priority`, `category`, `if`, and `validation` in `src/components/<name>/attributes.json` or `src/semantics/<name>/attributes.json` (see [`src/utils/README.md`](../src/utils/README.md) for rule options).
2. Wire `buildArgTypes` and `buildArgs` from `.storybook/utils/buildArgTypes.js` into the story's default export and story `args`.
3. Regenerate and verify the attributes schema:

```bash
npm run schema:attributes
npm run schema:attributes:check
```

[Back to top](#storybook-configuration-storybook)
