# Element Builder Addon (`.storybook/addons/element-builder`)

The **Element Builder** addon edits a component's element tree (`elements.json`), static partial (`<slug>.html`), and React component (`<slug>.jsx`) inside a Storybook bottom panel tab, with two-way Controls sync and unsaved live preview over Storybook's manager-to-preview channel [0.1.17].

Because `builder.json`, `index.jsx`, `treeModel.js`, and `.storybook/utils/elementsApi.js` load at Storybook startup, restart Storybook and hard-refresh the browser tab (`Cmd+Shift+R` / `Ctrl+Shift+R`) after editing them [0.1.17].

## Files

| File | Role |
| :--- | :--- |
| `builder.json` | Configures `panel.title`, `panel.defaultDir`, and the selectable `tags` dropdown list [0.1.17]. |
| `index.jsx` | Registers `caweb/element-builder/panel`, refreshes attribute keys on `caweb/attributes/updated` and panel activation, syncs bound tag and text values two-way with Controls via `useArgs()`, edits `tagBind` and collapsible `htmlAttrs` with reserved-attribute validation, manages tree actions (`+ Add Child`, `+ Add Sibling`, `↑`, `↓`, `Delete`), switches between `.html` and `.jsx` previews, and emits live preview events [0.1.17]. |
| `treeModel.js` | Pure tree helpers (`createNode`, `flattenTree`, `findNode`, `updateNode`, `appendChildNode`, `removeNode`, `moveSibling`), tag/attribute validators (`resolveTagName`, `validateHtmlAttrName`, `RESERVED_HTML_ATTRS`), plus client-side `previewHtml()` and `previewJsx()` [0.1.17]. |
| `livePreviewDecorator.jsx` | Preview-iframe decorator (`elementBuilderPreviewDecorator`) registered in `.storybook/preview.js` that renders unsaved drafts merging `context.args` with `draft.args`, dynamic `tagBind` tags, and interpolated `htmlAttrs` [0.1.17]. |
| `.storybook/utils/elementsApi.js` | Dev-only endpoints (`GET` and `POST /__caweb/elements` with `Cache-Control: no-store` and `attributeKeys` included in responses) mounted by `.storybook/middleware.js`, restricted to `src/components` and `src/semantics` [0.1.17]. |

## Configuration (`builder.json`)

```json
{
  "panel": {
    "title": "Element Builder",
    "defaultDir": "src/components/panel"
  },
  "tags": [
    { "value": "div", "label": "div" },
    { "value": "section", "label": "section" }
  ]
}
```

- `panel.title` — Tab heading shown in Storybook's addon bar (falls back to `"Element Builder"`) [0.1.17].
- `panel.defaultDir` — Fallback target path when `guessDirFromTitle()` cannot match `Components/...` or `Semantics/...` [0.1.17].
- `tags` — Array of `{ value, label }` entries populating the **Tag (fallback)** `<select>` [0.1.17]. Server validation requires lowercase HTML tag names matching `/^[a-z][a-z0-9-]*$/` [0.1.17].

## Node Schema (`elements.json`)

`elements.json` stores an array of root nodes with nested `children` [0.1.17]:

```json
[
  {
    "id": "el-root",
    "tag": "div",
    "tagBind": "",
    "attrs": {
      "classnames": ["panel"],
      "id": "",
      "style": {}
    },
    "htmlAttrs": {},
    "text": "",
    "bind": "",
    "children": [
      {
        "id": "el-heading",
        "tag": "h2",
        "tagBind": "titleHeadingLevel",
        "attrs": {
          "classnames": ["panel-title"],
          "id": "",
          "style": {}
        },
        "htmlAttrs": {
          "aria-labelledby": "{{panelId}}"
        },
        "text": "Panel Heading",
        "bind": "heading",
        "children": []
      }
    ]
  }
]
```

- `tag` — Lowercase fallback HTML element name [0.1.17]. Void elements (`img`, `input`, `br`, `hr`, and related HTML void tags) self-close in JSX and omit closing tags in HTML [0.1.17].
- `tagBind` — Optional attribute key from `attributes.json` (auto-suggested via `<datalist>`) that dynamically picks the rendered tag (for example, `titleHeadingLevel`), validated against `/^[a-z][a-z0-9-]*\$/` and non-void tags. Emits `data-tag-bind="<key>"` in `<slug>.html` and declares capitalized `Tag0`, `Tag1`, ... variables in `<slug>.jsx` falling back to `tag` via `||`.
- `attrs` — Uses the same shape as `schemas/README.md`: `classnames` (`string` or `string[]`), `id` (`string`), and `style` (plain object, converted to kebab-case inline CSS in `.html`).
- `htmlAttrs` — Optional map of extra HTML attributes (edited inside the collapsed **Extra HTML attributes** disclosure). Supports `{{attrKey}}` value interpolation, boolean HTML attributes (`checked`, `disabled`, `hidden`, `multiple`, `muted`, `open`, `readonly`, `required`, `selected`), React DOM prop mapping (`for` -> `htmlFor`, `tabindex` -> `tabIndex`, `readonly` -> `readOnly`, and related props), and rejects reserved names (`class`, `classname`, `id`, `style`, `data-bind`, `data-tag-bind`).
- `bind` — Optional attribute key from the component's `attributes.json` (auto-suggested via `<datalist>`) [0.1.17]. Emits `data-bind="<key>"` in `<slug>.html` and reads `values.<key>` (falling back to `text` via `||`) in `<slug>.jsx` and live preview [0.1.17].
- `text` — Static inner text or fallback text when `bind` is set [0.1.17].
- `children` — Nested child element nodes [0.1.17].

When generating `<slug>.jsx` and rendering live preview, root-level `attrs` and per-attribute `attrs.classnames` strings (`string` or `string[]`) from `attributes.json` merge onto the root or bound element alongside `values.className`.

## Channel Events & Controls Sync

- `caweb/attributes/updated` — Emitted by **Attribute Builder** after saving, deleting, or reordering attributes so **Element Builder** refreshes `attributesMap` and `data-bind` / `data-tag-bind` suggestions without discarding unsaved tree edits.
- `caweb/element-builder/preview` — Payload `{ storyId, elements, attributes, args }` emitted when **Live preview** is checked, the Element Builder tab is active, and the tree has unsaved changes (`isDirty`) [0.1.17]. `elementBuilderPreviewDecorator` merges `context.args` with `draft.args` for matching `context.id` [0.1.17].
- `caweb/element-builder/preview-clear` — Payload `{ storyId }` [0.1.17]. Restores the saved component after saving, clicking **Discard Unsaved Changes**, switching stories, or leaving the **Element Builder** tab [0.1.17].
