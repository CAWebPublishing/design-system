# Attribute Builder Configuration (`builder.json`)

`.storybook/addons/attribute-builder/builder.json` drives the panel tab title (with a live count pill of non-root attributes), fallback paths, documentation links, automatic `control` -> `divi.type` mapping, section visibility, field placement, field order, labels, placeholders, default selections, and dropdown options rendered by `index.jsx`, `sections.jsx`, and `formModel.js` [0.1.13].

After saving (`POST`), reordering (`PUT`), or deleting (`DELETE`) an attribute, `index.jsx` emits `caweb/attributes/updated` with `{ componentDir, attributes }` so **Element Builder** refreshes its `data-bind` and `data-tag-bind` key suggestions automatically [0.1.13].

Because `builder.json` is imported into Storybook's manager bundle, restart Storybook and hard-refresh the browser tab (`Cmd+Shift+R` / `Ctrl+Shift+R`) after editing it [0.1.13].

## Top-Level Structure

```json
{
  "panel": {},
  "controlToDiviType": {},
  "sections": {},
  "fields": {}
}
```

### 1. `panel`

Controls tab-level defaults and the optional top-bar link in `index.jsx`, plus fallback values in `formModel.js` [0.1.13]:

| Key | Type | Description |
| --- | --- | --- |
| `title` | `string` | Label shown on the Storybook addon panel tab beside the live attribute counter pill (falls back to `"Attribute Builder"`) [0.1.13]. |
| `defaultDir` | `string` | Fallback directory path when `guessDirFromTitle()` cannot match `Components/...` or `Semantics/...`, and placeholder on the target directory input [0.1.13]. |
| `defaultCategory` | `string` | Fallback `category` value used by `createEmptyForm()` when no story title segment is available [0.1.13]. |
| `docsUrl` | `string` | Optional URL rendered as a link in the top action bar (`target="_blank" rel="noopener noreferrer"`). Omit or leave empty to hide it [0.1.13]. |
| `docsLabel` | `string` | Link text shown for `panel.docsUrl` (falls back to `"More info"`) [0.1.13]. |

### 2. `controlToDiviType`

Maps a Storybook `control` type string to a `divi.type` value whenever you change the `control` field in `index.jsx` (`resolveDiviTypeForControl()` in `formModel.js`):

```json
"controlToDiviType": {
  "boolean": "toggle",
  "file": "upload"
}
```

- Keys match the resolved Storybook control type (such as `"boolean"` or `"file"`).
- Values only apply when a matching option exists inside `fields.diviType.options`. Removing `"toggle"` or `"upload"` from `fields.diviType.options` disables that auto-selection without editing JS.
- Setting `control` to `"boolean"` also switches `defaultValueText` to a `role="switch"` toggle button (`False` / `True`) and parses saved defaults as booleans. Changing `type` alone leaves the textarea in place.

### 3. `sections`

Turns individual fieldsets on or off and sets their `<legend>` headings in `sections.jsx` [0.1.13]:

| Section Key | Component in `sections.jsx` | Default Fields (`SECTION_FIELDS`) |
| --- | --- | --- |
| `core` | `CoreControlSection` | `key`, `label`, `type`, `priority`, `category`, `control`, `attrRequired`, `description`, and `defaultValueText` [0.1.13]. |
| `options` | `OptionsAndConditionSection` | `optionsText` and `labelsText` [0.1.13]. |
| `condition` | `OptionsAndConditionSection` | `ifArg`, `ifOperator`, and `ifValueText` [0.1.13]. |
| `validation` | `ValidationSection` | `validationType`, `validationDomain`, `allowRelative`, `required`, and `itemField` [0.1.13]. |
| `divi` | `DiviMappingSection` | `diviType`, `diviGroup`, `diviD4Name`, and `diviD4Expand` [0.1.13]. |
| `attrs` | `HtmlAttrsSection` | `attrsClassnamesText`, `attrsId`, and `attrsStyleText` [0.1.13]. |

Each section object accepts [0.1.13]:

- `enabled` (`boolean`) — Set to `false` to hide that fieldset without removing saved values from existing attributes [0.1.13].
- `legend` (`string`) — Text rendered inside the section's `<legend>` [0.1.13].

When both `options.enabled` and `condition.enabled` are `false`, `OptionsAndConditionSection` returns `null` so no empty wrapper column is rendered [0.1.13].

### 4. `fields`

Configures individual form inputs keyed by their internal state name in `formModel.js` [0.1.13]. Each field joins the section named in `section` (falling back to `SECTION_FIELDS` when omitted) and sorts by numeric `priority` first, then `builder.json` key order [0.1.13].

Adding a non-empty `options` array to any field entry automatically renders it as a `<select>` dropdown in `sections.jsx` [0.1.13]. If an existing attribute holds a saved value outside that list, `renderField()` adds a temporary `<option>` so the saved value stays visible and intact on save [0.1.13].

| Property | Type | Used By | Description |
| --- | --- | --- | --- |
| `section` | `string` | All fields | Optional section key (`core`, `options`, `condition`, `validation`, `divi`, or `attrs`) that moves the field into that fieldset [0.1.13]. |
| `label` | `string` | All fields | Visible `<label>` or checkbox text rendered by `FieldHeading` [0.1.13]. |
| `priority` | `number` | All fields | Optional numeric sort override within the section (lower numbers render first; ties follow `builder.json` key order) [0.1.13]. |
| `placeholder` | `string` | Text inputs & textareas | Input placeholder hint. `defaultValueText` overrides its placeholder when `type` is `array` or `object`, and `ifValueText` overrides its placeholder when `ifOperator` is `truthy` or `exists` [0.1.13]. |
| `default` | `string` | `type`, `control`, `ifOperator`, `validationType`, `diviType` | Initial value used by `createEmptyForm()` (new attributes automatically default `priority` to `count + 1`) [0.1.13]. |
| `options` | `Array<string \| { value, label }>` | Any field | Converts the field into a `<select>` dropdown. Strings set both `value` and text; objects map `value` and `label` [0.1.13]. |
| `docsUrl` | `string` | All fields | Optional inline documentation link beside the label (`target="_blank" rel="noopener noreferrer"`) [0.1.13]. |
| `docsLabel` | `string` | All fields | Link text for `docsUrl` (falls back to `"Docs"`) [0.1.13]. |

## Common Customization Recipes

- **Add a new auto-mapped Divi control type:** add the entry to `fields.diviType.options` (for example, `{ "value": "range", "label": "range" }`), then add `"range": "range"` inside `controlToDiviType`.
- **Move a field into another fieldset:** add `"section": "core"` and `"priority": 1` on any field key under `fields` without modifying `sections.jsx`.
- **Add an inline reference link beside a field:** set `"docsUrl"` and `"docsLabel"` on that field entry.

Keep server-side validation aligned when adding values to constrained fields [0.1.13]:

- `type`, `ifOperator`, and `validationType` are checked against allowlists (`VALID_TYPES`, `VALID_IF_OPERATORS`, and `VALID_VALIDATION_TYPES`) in both `.storybook/utils/attributesApi.js` and `scripts/generate-attributes-schema.js` [0.1.13].
- `control` (any non-empty string, `false`, or `{ type, labels, ... }` object) and `diviType` (any non-empty string) accept open values in both files, so new dropdown options only need to be added to `builder.json` [0.1.13].
- Providing `labelsText` alongside `optionsText` writes `control: { type, labels }` with `options` at the top level of the attribute entry.
- `diviD4Name` accepts one or more comma-separated snake_case keys (storing a single string or `string[]`), and pairing it with `diviD4Expand` saves `{ name, expand }` (`VALID_D4_OBJECT_KEYS` / `ALLOWED_D4_OBJECT_KEYS`) [0.1.13].
- `attrsClassnamesText` accepts plain class names one per line or a JSON array mixing strings and conditional rule objects. Root rules use `attr` to identify their controlling attribute; attribute rules use their owning attribute. See `schemas/README.md` for the rule format. Selecting **Edit: root attrs (component root)** saves or deletes component-root `attrs` while keeping `attrs` pinned first and regular attribute keys sorted and renumbered `1..N`.
