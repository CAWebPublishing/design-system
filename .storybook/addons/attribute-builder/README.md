# Attribute Builder Configuration (`builder.json`)

`.storybook/addons/attribute-builder/builder.json` drives the panel title, fallback paths, documentation links, section visibility, section placement, field order, field labels, placeholders, default selections, and dropdown options rendered by the Attribute Builder addon (`index.jsx`, `sections.jsx`, and `formModel.js`) [0.1.17].

After saving (`POST`), reordering (`PUT`), or deleting (`DELETE`) an attribute, `index.jsx` emits `caweb/attributes/updated` with `{ componentDir, attributes }` so **Element Builder** refreshes its `data-bind` and `data-tag-bind` key suggestions automatically [0.1.17].

Because `builder.json` is imported by the Storybook manager bundle, restart Storybook and hard-refresh the browser tab (`Cmd+Shift+R` / `Ctrl+Shift+R`) after editing it [0.1.17].

## Top-Level Structure

```json
{
  "panel": {},
  "sections": {},
  "fields": {}
}
```

### 1. `panel`

Controls tab-level defaults and the optional footer link in `index.jsx`, plus fallback values in `formModel.js` [0.1.17]:

| Key | Type | Description |
| --- | --- | --- |
| `title` | `string` | Label shown on the Storybook addon panel tab (falls back to `"Attribute Builder"`) [0.1.17]. |
| `defaultDir` | `string` | Fallback directory path when `guessDirFromTitle()` cannot match `Components/...` or `Semantics/...`, and placeholder on the target directory input [0.1.17]. |
| `defaultCategory` | `string` | Fallback `category` value used by `createEmptyForm()` when no story title segment is available [0.1.17]. |
| `docsUrl` | `string` | Optional URL rendered as a link in the bottom action bar (`target="_blank" rel="noopener noreferrer"`). Omit or leave empty to hide it [0.1.17]. |
| `docsLabel` | `string` | Link text shown for `panel.docsUrl` (falls back to `"More info"`) [0.1.17]. |

### 2. `sections`

Turns individual fieldsets on or off and sets their `<legend>` headings in `sections.jsx` [0.1.17]:

| Section Key | Component in `sections.jsx` | Default Fields (`SECTION_FIELDS`) |
| --- | --- | --- |
| `core` | `CoreControlSection` | `key`, `label`, `type`, `priority`, `category`, `control`, `attrRequired`, `description`, and `defaultValueText` [0.1.17]. |
| `options` | `OptionsAndConditionSection` | `optionsText` and `labelsText` [0.1.17]. |
| `condition` | `OptionsAndConditionSection` | `ifArg`, `ifOperator`, and `ifValueText` [0.1.17]. |
| `validation` | `ValidationSection` | `validationType`, `validationDomain`, `allowRelative`, `required`, and `itemField` [0.1.17]. |
| `divi` | `DiviMappingSection` | `diviType`, `diviGroup`, `diviD4Name`, and `diviD4Expand` [0.1.17]. |
| `attrs` | `HtmlAttrsSection` | `attrsClassnamesText`, `attrsId`, and `attrsStyleText` [0.1.17]. |

Each section object accepts [0.1.17]:

- `enabled` (`boolean`) — Set to `false` to hide that fieldset without removing its saved values from existing attributes (existing keys remain preserved in state when updating an attribute) [0.1.17].
- `legend` (`string`) — Text rendered inside the section's `<legend>` [0.1.17].

When both `options.enabled` and `condition.enabled` are `false`, `OptionsAndConditionSection` returns `null` so no empty wrapper column is rendered [0.1.17].

### 3. `fields`

Configures individual form inputs keyed by their internal state name in `formModel.js` [0.1.17]. Each field joins the section named in its `section` property, falling back to `SECTION_FIELDS` when `section` is omitted [0.1.17]. Within each section, fields render in the order their keys appear under `fields` in `builder.json` (any omitted built-in field still assigned to that section appends at the end in its default order from `SECTION_FIELDS`), with optional `priority` sorting applied first [0.1.17].

Adding a non-empty `options` array to **any** field entry in `builder.json` automatically renders that field as a `<select>` dropdown in `sections.jsx` [0.1.17]. If an existing attribute holds a saved value outside that list (such as `false` or a JSON object string on `control`), `renderField()` adds a temporary `<option>` for it so the value stays visible and preserved on save [0.1.17].

| Property | Type | Used By | Description |
| --- | --- | --- | --- |
| `section` | `string` | All fields | Optional section key (`core`, `options`, `condition`, `validation`, `divi`, or `attrs`) that moves the field into that fieldset. Falls back to `SECTION_FIELDS` when omitted [0.1.17]. |
| `label` | `string` | All fields | Visible `<label>` or checkbox text rendered by `FieldHeading` [0.1.17]. |
| `priority` | `number` | All fields | Optional numeric sort override within the field's section (lower numbers render first; ties preserve `builder.json` key order) [0.1.17]. |
| `placeholder` | `string` | Text inputs & textareas | Input placeholder hint. `defaultValueText` overrides its placeholder automatically when `type` is `boolean`, `array`, or `object`, and `ifValueText` overrides its placeholder when `ifOperator` is `truthy` or `exists` [0.1.17]. |
| `default` | `string` | Any field with `default` wired in `formModel.js` (`type`, `control`, `ifOperator`, `validationType`, `diviType`) | Initial value used by `createEmptyForm()` (and fallback in `attributeToForm()` when omitted on an existing entry) [0.1.17]. |
| `options` | `Array<string \| { value, label }>` | Any field | Automatically turns the field into a `<select>` dropdown via `renderOptions()`. Plain strings use the same string for both `value` and displayed text; objects map `value` to `<option value>` and `label` to visible text [0.1.17]. |
| `docsUrl` | `string` | All fields | Optional inline documentation link rendered directly beside that field's label (`target="_blank" rel="noopener noreferrer"`, calling `e.stopPropagation()` so clicking it does not focus the wrapping `<label>` control) [0.1.17]. |
| `docsLabel` | `string` | All fields | Text shown for that field's `docsUrl` link (falls back to `"Docs"`) [0.1.17]. |

## Example Field With Section Override, Priority, Inline Link, and Dropdown Options

```json
"diviType": {
  "section": "divi",
  "label": "divi.type (control type override)",
  "priority": 1,
  "default": "",
  "docsUrl": "https://js.org",
  "docsLabel": "Docs",
  "options": [
    { "value": "", "label": "Auto-infer" },
    { "value": "text", "label": "text" },
    { "value": "richtext", "label": "richtext" },
    { "value": "upload", "label": "upload" },
    { "value": "range", "label": "range" }
  ]
}
```

Keep server-side validation aligned when adding values to constrained fields [0.1.17]:

- `type`, `ifOperator`, and `validationType` are checked against allowlists (`VALID_TYPES`, `VALID_IF_OPERATORS`, and `VALID_VALIDATION_TYPES`) in both `.storybook/utils/attributesApi.js` and `scripts/generate-attributes-schema.js` [0.1.17].
- `control` (any non-empty string, `false`, or Storybook control config object) and `diviType` (any non-empty string) accept open values in both `attributesApi.js` and `scripts/generate-attributes-schema.js`, so new dropdown options only need to be added to `builder.json` [0.1.17].
- `diviD4Name` accepts one or more comma-separated snake_case keys (storing a single string or `string[]`), and pairing it with `diviD4Expand` saves `{ name, expand }` (`VALID_D4_OBJECT_KEYS` / `ALLOWED_D4_OBJECT_KEYS`) [0.1.17].
- `attrsClassnamesText` accepts plain class names one per line (no JSON rule objects), saving a single non-empty `string` or `string[]` (`component`, `component-default`, and `component-id` placeholders in `builder.json`).
