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

- `value` is the fallback HTML element tag used when `tagBind` is empty or unset.
- `label` is the visible text shown inside the dropdown.

## Node Schema

- `tag` — Fallback HTML tag string selected from `tags`.
- `tagBind` — Attribute key for dynamic heading or wrapper tags, synced two-way with Controls via `useArgs()` and stored in `elements.json` without emitting a `data-tag-bind` attribute.
- `visibility` — Optional `{ "attr": "showButton", "when": true }` condition controlling whether the element and its children render. Use `notWhen` for inequality; comparisons use the same typed values as conditional classes.
- `attrs` — Element-level `classnames` can contain static strings and conditional rule objects; `id` is a string and `style` is a plain object converted to kebab-case inline CSS in `.html`.
- `classBind` — Default attribute key for element-level conditional classnames without their own `attr`. When unset, those rules use the content binding.
- `htmlAttrs` — Extra non-reserved attributes supporting `{{attrKey}}` interpolation.
- `bind` — Attribute key for dynamic inner content, synced two-way with Controls via `useArgs()` and stored in `elements.json` without emitting a `data-bind` attribute.
- `text` — Inner text, or fallback when the bound value is empty. Supports `{{attrKey}}` interpolation from Controls; generated static HTML retains the tokens.
- `children` — Nested child element nodes.

When generating `<slug>.jsx` and rendering live preview, root-level and per-attribute `attrs.classnames` from `attributes.json` merge onto the root or bound element alongside `values.className`. Conditional rules are evaluated against their controlling attribute; all matching rules apply. See `schemas/README.md` for the format.

The output preview follows the current story's Controls values, including when both panels are open in Split View.
Unsaved element changes, including interpolated extra HTML attributes, also update the Storybook canvas while **Live preview** is enabled; disabling it or discarding changes restores the saved story.

## Conditional classnames

Select the element, expand **attrs.classnames**, and use **Add Class**. Choose **Static** for a class that can include `{{attrKey}}` placeholders, or **Conditional** to select an attribute, an equal-to or not-equal-to operator, and a class name. Static placeholders use current Controls values in previews and generated JSX; missing or null values become empty strings. Saved static HTML retains the placeholders. Conditional class names can include `{{value}}` to insert the attribute value. Condition values can be text, numbers, or booleans. Each conditional class can use a different attribute. Existing rules containing both conditions remain intact until an individual operator is selected.

For example, add the static class `card`, then two conditional classes bound to `layout`: one with **When equal to** `custom` and class `card-default`, and another with **When not equal to** `custom` and class `card-{{value}}`. They are stored as:

```json
[
  "card",
  { "attr": "layout", "when": "custom", "class": "card-default" },
  { "attr": "layout", "notWhen": "custom", "class": "card-{{value}}" }
]
```

With `layout` set to `custom`, this produces `card card-default`; with `layout` set to `standout`, it produces `card card-standout`. Existing `template` rules remain supported. Existing rules without their own `attr` continue using `classBind`, or the content binding when `classBind` is unset. Incomplete or invalid entries are excluded from previews and prevent saving. The live preview and JSX use current control values; saved static HTML includes only static class entries.

## Conditional element visibility

Select an element and set **Visibility** to **Conditional**, then choose an attribute, operator, and typed value. The element and its descendants render only when the condition matches; missing or null values do not match. Invalid rules are not applied in previews and prevent saving. The live preview, HTML preview, and generated JSX evaluate the rule. Saved static HTML retains the element because it has no runtime controls.

## Common Customization Recipes

- **Add semantic HTML tags (such as `figure`, `figcaption`, `main`, or `aside`):** append `{ "value": "figure", "label": "figure" }` objects to `tags`.
- **Adjust when the panel collapses to stacked mode:** raise or lower `layout.wideBreakpoint` (for example, `720` on smaller laptop screens or `960` to give **Generated Output Preview** more minimum width).
- **Add project-specific autocomplete attributes:** append strings like `"loading"`, `"decoding"`, or `"data-bs-toggle"` to `commonHtmlAttrs`.
