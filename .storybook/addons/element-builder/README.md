# Element Builder Configuration (`builder.json`)

`.storybook/addons/element-builder/builder.json` configures the panel tab label, fallback component directory, responsive dock layout widths, autocomplete suggestions for extra HTML attributes, and the allowed tag list rendered by `index.jsx`. Visual styles live separately in `.storybook/addons/element-builder/styles.js` (re-exporting shared base form styles from `../attribute-builder/styles.js`).

Because `builder.json` is imported into Storybook's manager bundle, restart Storybook and hard-refresh the browser tab (`Cmd+Shift+R` / `Ctrl+Shift+R`) after editing it.

## Top-Level Structure

```json
{
  "panel": {},
  "layout": {},
  "commonHtmlAttrs": [],
  "tags": []
}
```

### 1. `panel`

Controls tab metadata and fallback path resolution in `index.jsx`:

| Key | Type | Default | Description |
| --- | --- | --- | --- |
| `title` | `string` | `"Element Builder"` | Label displayed on the Storybook panel tab. |
| `defaultDir` | `string` | `"src/components/panel"` | Placeholder on the target directory input when no story path is loaded. |

### 2. `layout`

Controls how `ResizeObserver` switches between bottom-docked (single non-wrapping horizontal row with **Element Tree**, **Selected Element**, and a flex-growing **Generated Output Preview** on the right) and side-docked (vertical single-column stack):

| Key | Type | Default | Description |
| --- | --- | --- | --- |
| `wideBreakpoint` | `number` | `820` | Minimum panel width in pixels required to lay out the three panes side by side without wrapping. Below this width, all panes stack vertically at `100%` width. |
| `treeWidth` | `number` | `240` | Fixed pixel width (`flex: 0 0 <treeWidth>px`) of the **Element Tree** pane in wide/bottom-docked mode. |
| `selectedWidth` | `number` | `280` | Fixed pixel width (`flex: 0 0 <selectedWidth>px`) of the **Selected Element** pane in wide/bottom-docked mode. Any remaining horizontal width goes to **Generated Output Preview** (`flex: 1 1 0%`). |

### 3. `commonHtmlAttrs`

Array of HTML and ARIA attribute names populating the `<datalist id="caweb-common-html-attrs">` autocomplete dropdown under **Extra HTML attributes**:

```json
"commonHtmlAttrs": [
  "role",
  "aria-label",
  "aria-labelledby",
  "aria-describedby",
  "aria-expanded",
  "aria-controls",
  "aria-hidden",
  "tabindex",
  "type",
  "href",
  "target",
  "rel",
  "alt",
  "title"
]
```

- Any valid HTML or `aria-*` / `data-*` attribute can still be typed manually even if omitted from `commonHtmlAttrs`.
- Reserved attributes (`class`, `id`, `style`, `data-bind`, `data-tag-bind`) are still validated and blocked by `validateHtmlAttrName()` so they stay managed by their dedicated fields.

### 4. `tags`

Array of `{ value, label }` entries populating the **Tag (fallback)** `<select>` dropdown for each node in the tree:

```json
"tags": [
  { "value": "div", "label": "div" },
  { "value": "section", "label": "section" },
  { "value": "figure", "label": "figure" },
  { "value": "figcaption", "label": "figcaption" }
]
```

- `value` is the HTML element tag written to `elements.json`, `<slug>.html`, and `<slug>.jsx` when `tagBind` (`data-tag-bind`) is empty or unset.
- `label` is the visible text shown inside the dropdown.

## Node Schema

- `tag` — Fallback HTML tag string selected from `tags`.
- `tagBind` — Attribute key mapped to `data-tag-bind` for dynamic heading or wrapper tags, synced two-way with Controls via `useArgs()`.
- `attrs` — Element-level `classnames` are plain strings; `id` is a string and `style` is a plain object converted to kebab-case inline CSS in `.html`.
- `htmlAttrs` — Extra non-reserved attributes supporting `{{attrKey}}` interpolation.
- `bind` — Attribute key mapped to `data-bind` for dynamic inner content, synced two-way with Controls via `useArgs()`.
- `text` — Fallback inner text when unbound or empty.
- `children` — Nested child element nodes.

When generating `<slug>.jsx` and rendering live preview, root-level and per-attribute `attrs.classnames` from `attributes.json` merge onto the root or bound element alongside `values.className`. Conditional rules are evaluated against their controlling attribute; all matching rules apply. See `schemas/README.md` for the format.

## Common Customization Recipes

- **Add semantic HTML tags (such as `figure`, `figcaption`, `main`, or `aside`):** append `{ "value": "figure", "label": "figure" }` objects to `tags`.
- **Adjust when the panel collapses to stacked mode:** raise or lower `layout.wideBreakpoint` (for example, `720` on smaller laptop screens or `960` to give **Generated Output Preview** more minimum width).
- **Add project-specific autocomplete attributes:** append strings like `"loading"`, `"decoding"`, or `"data-bs-toggle"` to `commonHtmlAttrs`.
