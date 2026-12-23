# Attribute Builder Configuration (`builder.json`)

`.storybook/addons/attribute-builder/builder.json` drives the panel tab title (with a live count pill of non-root attributes), fallback paths, documentation links, automatic `control` -> `divi.type` mapping, section visibility, field placement, field order, labels, placeholders, default selections, and dropdown options rendered by `index.jsx`, `sections.jsx`, and `formModel.js` [0.1.13].

After loading, saving (`POST`), reordering (`PUT`), restoring, or deleting (`DELETE`) an attribute, `index.jsx` emits `caweb/attributes/updated` with the component directory, attributes, defaults, and saved order so open builders targeting that directory stay synchronized. Other directories are not switched. Unsaved edits are preserved if another panel removes the selected attribute.

Shared event names and form styles live in [`../shared/events.js`](../shared/events.js) and [`../shared/styles.js`](../shared/styles.js).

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

Attribute key, label, and description are marked with a red asterisk before the label, are
required, and cannot contain only whitespace. Root `attrs` editing does not
require these fields.
The conditional **Target arg** dropdown lists all attributes in their current
order, including changes made in another open Attribute Builder for the same
directory. Moving an attribute changes its position in the file without changing
its priority; Controls continue to sort by priority. Choose **Custom target arg**
to enter a value outside that list.
New attributes start with an empty key and a placeholder.
Unsaved edits preview in the current story's Controls, and changes to a default
value update the canvas. Category changes regroup Controls immediately,
including clearing a category to remove its group. Priority edits reorder
Controls without saving. The Controls panel subscribes to draft-preview events
so these updates also render in Split View. Invalid intermediate input leaves the last valid
preview visible. Clear the form or switch attributes to discard the preview.
The Controls **Update story** action saves cleared colors as empty strings so
previously saved colors do not reappear after a reload.
Deleting an attribute also removes its static `args` and `argTypes` overrides
from related stories. Rendering code is left unchanged. If a related story has
dynamic overrides that cannot be inspected safely, deletion stops with a
message so those overrides can be updated manually first.
**Undo Delete** restores a deleted attribute, its default, and its removed
story overrides, while retaining subsequent changes to other attributes.
Undo stops without changing files if the key already exists or a rewritten
story has changed since deletion. Deletion history is available only for the
current Storybook session; restarting the server or refreshing the manager
clears it.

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
- The `attrs.classnames` editor shares **Add Class**, **Static** / **Conditional** types, equal-to / not-equal-to operators, and text, number, or boolean condition values with Element Builder. Root rules select a controlling attribute; individual attribute rules use their owning attribute. Conditional outputs support `{{value}}`. Existing static strings, rule arrays, `template` outputs, and combined conditions remain editable without changing their format. Incomplete rules show validation errors and cannot be saved. See `schemas/README.md` for the rule format. Selecting **Edit: root attrs (component root)** saves or deletes component-root `attrs` while keeping `attrs` pinned first and preserving attribute order and priorities.
