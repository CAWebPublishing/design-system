# Attributes Schema (`schemas/attributes.schema.json`)

Every component and semantic partial under `src/components/` and `src/semantics/` defines its controls, HTML attributes, validation rules, and Divi mapping in `attributes.json` alongside default values in `default-attributes.json`.

`scripts/generate-attributes-schema.js` validates those files and generates `schemas/attributes.schema.json`. Run both commands when updating attributes or schema rules:

```bash
npm run schema:attributes
npm run schema:attributes:check
```

## HTML Attributes (`attrs`)

`attrs` can appear at the root of `attributes.json` (static attributes applied to the component root) and/or inside an individual attribute entry (dynamic attributes driven by that attribute's value). Only three keys are allowed (`additionalProperties: false`):

- `classnames` (`string | array`) — A class string or an array mixing plain strings and conditional rule objects:
  - Condition key (at least one required): `when` or `notWhen`
  - Output key (exactly one required): `template` (for example, `"example-{{value}}"`) or `class` (for example, `"example-default"`)
- `id` (`string`) — Element `id` string.
- `style` (`object`) — Inline CSS style map.

## Attribute Entry Keys (`attributes.json`)

| Key | Type | Required | Description |
| --- | --- | --- | --- |
| `label` | `string` | Yes (or `name`) | Non-empty display label shown in Storybook Controls. |
| `name` | `string` | Yes (or `label`) | Alternate display name matching Storybook's `argTypes.<key>.name`. |
| `type` | `string` | No | One of `string`, `number`, `boolean`, `array`, or `object`. |
| `priority` | `number` | No | Group sort order (`minimum: 1`), encoded with leading `\u200B` prefixes in `.storybook/utils/buildArgTypes.js`. |
| `category` | `string` | No | Controls group heading (mapped to `table.category`). |
| `description` | `string` | No | Help text displayed in Storybook Controls and ArgTypes tables. |
| `required` | `boolean` | No | Marks the attribute itself as required. |
| `control` | `string \| object \| false` | No | Control string override, `{ type, accept, labels, max, min, presetColors, step }`, or `false`. |
| `options` | `array` | No | Finite list of allowed values for choice controls. |
| `labels` | `object` | No | Top-level option label map (`Record<string, string>`). Requires `options`. |
| `attrs` | `object` | No | Attribute-scoped HTML attributes (`classnames`, `id`, `style` only). |
| `if` | `object` | No | Conditional visibility rule (`arg` plus one operator). |
| `validation` | `object` | No | Declarative link or email validation rules checked live in Storybook. |
| `divi` | `object` | No | Divi module generator settings (`type`, `group`, and `d4`). |

### Conditional Rules (`if`)

Specify `arg` (non-empty string) plus one operator key (`minProperties: 2`, `maxProperties: 2`, `additionalProperties: false`):

- `eq` — Shown when `arg` equals the given value.
- `neq` — Shown when `arg` does not equal the given value.
- `truthy` — Boolean; shown when `arg` is truthy (`true`) or falsy (`false`). For boolean attributes mapped to Divi toggles, `scripts/divi/attribute-mapper.js` normalizes `true` / `false` to `"on"` / `"off"`.
- `exists` — Boolean; shown when `arg` is defined (`true`) or undefined (`false`).
- `includes` — Repo extension mapped to `__<arg>_includes_<value>` mirror keys by `.storybook/utils/buildArgTypes.js`.

### Validation Rules (`validation`)

`additionalProperties: false` applies inside `validation`:

- `type` — `'url'`, `'email'`, or `'any'`.
- `domain` — Non-empty domain restriction string (for example, `'example.gov'`).
- `allowRelative` — Boolean allowing relative paths such as `/path`.
- `required` — Boolean requiring a non-empty value.
- `itemField` — Non-empty field name checked on each object item in an array; only valid when the attribute's `type` is `'array'`.

### Divi Mapping (`divi`)

Read by `scripts/divi/attribute-mapper.js`, `scripts/divi/utils.js` (`resolveDiviType`), and `scripts/divi/settings-builder.js`:

- `type` — Explicit Divi control type override when mapping from Storybook (for example, mapping a Storybook `file` control to Divi `upload`, or specifying `text`, `richtext`, `toggle`, `select`, `radio`, `inline-radio`, `color`, or `upload`). When `type` resolves to `toggle`, `normalizeToggleValue()` converts `true` / `"true"` to `"on"` and `false` / `"false"` / empty values to `"off"`.
- `group` — Non-empty string overriding the inferred Divi settings group.
- `d4` — Legacy Divi 4 shortcode attribute mapping, accepting:
  - A non-empty string (for example, `'example_variant'`).
  - A non-empty array of non-empty strings.
  - An object with `name` (non-empty string replacing the default `toSnakeCase(key)` primary key), `aliases` (additional legacy D4 attribute names mapped to the same Divi 5 path), and/or `expand` (non-empty function name for `valueExpansionFunctionMap`).

## Example

```json
{
  "attrs": {
    "classnames": [
      "example"
    ],
    "id": "example-root",
    "style": {
      "display": "block"
    }
  },
  "variant": {
    "name": "Display Variant",
    "description": "Select the display variant for the component.",
    "control": {
      "type": "select",
      "labels": {
        "default": "Default",
        "primary": "Primary",
        "secondary": "Secondary",
        "custom": "Custom"
      }
    },
    "options": [
      "default",
      "primary",
      "secondary",
      "custom"
    ],
    "attrs": {
      "classnames": [
        {
          "notWhen": "custom",
          "template": "example-{{value}}"
        },
        {
          "when": "custom",
          "class": "example-default"
        }
      ]
    },
    "divi": {
      "type": "select",
      "d4": "example_variant",
      "group": "mainStyle"
    }
  }
}
```
