# Attribute Builder Configuration (`builder.json`)

`.storybook/addons/attribute-builder/builder.json` drives the panel title, fallback paths, documentation links, section visibility, section placement, field order, field labels, placeholders, default selections, and dropdown options rendered by the Attribute Builder addon (`index.jsx`, `sections.jsx`, and `formModel.js`).

Because `builder.json` is imported by the Storybook manager bundle, restart Storybook and hard-refresh the browser tab (`Cmd+Shift+R` / `Ctrl+Shift+R`) after editing it.

## Top-Level Structure

```json
{
  "panel": {},
  "sections": {},
  "fields": {}
}
```

### 1. `panel`

Controls tab-level defaults and the optional footer link in `index.jsx`, plus fallback values in `formModel.js`:

| Key | Type | Description |
| --- | --- | --- |
| `title` | `string` | Label shown on the Storybook addon panel tab (falls back to `"Attribute Builder"`). |
| `defaultDir` | `string` | Fallback directory path when `guessDirFromTitle()` cannot match `Components/...` or `Semantics/...`, and placeholder on the target directory input. |
| `defaultCategory` | `string` | Fallback `category` value used by `createEmptyForm()` when no story title segment is available. |
| `docsUrl` | `string` | Optional URL rendered as a link in the bottom action bar (`target="_blank" rel="noopener noreferrer"`). Omit or leave empty to hide it. |
| `docsLabel` | `string` | Link text shown for `panel.docsUrl` (falls back to `"More info"`). |

### 2. `sections`

Turns individual fieldsets on or off and sets their `<legend>` headings in `sections.jsx`:

| Section Key | Component in `sections.jsx` | Default Fields (`SECTION_FIELDS`) |
| --- | --- | --- |
| `core` | `CoreControlSection` | `key`, `label`, `type`, `priority`, `category`, `control`, `attrRequired`, `description`, and `defaultValueText`. |
| `options` | `OptionsAndConditionSection` | `optionsText` and `labelsText`. |
| `condition` | `OptionsAndConditionSection` | `ifArg`, `ifOperator`, and `ifValueText`. |
| `validation` | `ValidationSection` | `validationType`, `validationDomain`, `allowRelative`, `required`, and `itemField`. |
| `divi` | `DiviMappingSection` | `diviType`, `diviGroup`, `diviD4Name`, `diviD4Aliases`, and `diviD4Expand`. |
| `attrs` | `HtmlAttrsSection` | `attrsClassnamesText`, `attrsId`, and `attrsStyleText`. |

Each section object accepts:

- `enabled` (`boolean`) — Set to `false` to hide that fieldset without removing its saved values from existing attributes (existing keys remain preserved in state when updating an attribute).
- `legend` (`string`) — Text rendered inside the section's `<legend>`.

When both `options.enabled` and `condition.enabled` are `false`, `OptionsAndConditionSection` returns `null` so no empty wrapper column is rendered.

### 3. `fields`

Configures individual form inputs keyed by their internal state name in `formModel.js`. Each field joins the section named in its `section` property, falling back to `SECTION_FIELDS` when `section` is omitted. Within each section, fields render in the order their keys appear under `fields` in `builder.json` (any omitted built-in field still assigned to that section appends at the end in its default order from `SECTION_FIELDS`), with optional `priority` sorting applied first.

Adding a non-empty `options` array to **any** field entry in `builder.json` automatically renders that field as a `<select>` dropdown in `sections.jsx`. If an existing attribute holds a saved value outside that list (such as `false` or a JSON object string on `control`), `renderField()` adds a temporary `<option>` for it so the value stays visible and preserved on save.

| Property | Type | Used By | Description |
| --- | --- | --- | --- |
| `section` | `string` | All fields | Optional section key (`core`, `options`, `condition`, `validation`, `divi`, or `attrs`) that moves the field into that fieldset. Falls back to `SECTION_FIELDS` when omitted. |
| `label` | `string` | All fields | Visible `<label>` or checkbox text rendered by `FieldHeading`. |
| `priority` | `number` | All fields | Optional numeric sort override within the field's section (lower numbers render first; ties preserve `builder.json` key order). |
| `placeholder` | `string` | Text inputs & textareas | Input placeholder hint. `defaultValueText` overrides its placeholder automatically when `type` is `boolean`, `array`, or `object`, and `ifValueText` overrides its placeholder when `ifOperator` is `truthy` or `exists`. |
| `default` | `string` | Any field with `default` wired in `formModel.js` (`type`, `control`, `ifOperator`, `validationType`, `diviType`) | Initial value used by `createEmptyForm()` (and fallback in `attributeToForm()` when omitted on an existing entry). |
| `options` | `Array<string \| { value, label }>` | Any field | Automatically turns the field into a `<select>` dropdown via `renderOptions()`. Plain strings use the same string for both `value` and displayed text; objects map `value` to `<option value>` and `label` to visible text. |
| `docsUrl` | `string` | All fields | Optional inline documentation link rendered directly beside that field's label (`target="_blank" rel="noopener noreferrer"`, calling `e.stopPropagation()` so clicking it does not focus the wrapping `<label>` control). |
| `docsLabel` | `string` | All fields | Text shown for that field's `docsUrl` link (falls back to `"Docs"`). |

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

Keep server-side validation aligned when adding values to constrained fields:

- `type`, `ifOperator`, and `validationType` are checked against allowlists (`VALID_TYPES`, `VALID_IF_OPERATORS`, and `VALID_VALIDATION_TYPES`) in both `.storybook/utils/attributesApi.js` and `scripts/generate-attributes-schema.js`.
- `control` (any non-empty string, `false`, or Storybook control config object) and `diviType` (any non-empty string) accept open values in both `attributesApi.js` and `scripts/generate-attributes-schema.js`, so new dropdown options only need to be added to `builder.json`.
