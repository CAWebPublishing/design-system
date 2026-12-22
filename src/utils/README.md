# Utilities (`src/utils`)

Shared helpers and lightweight wrapper components used across the **CAWebPublishing Design System** and Storybook. Inside `src/components/` and `src/semantics/`, import these files via relative paths (for example, `../../utils/validation.js`) so published package builds do not depend on local path aliases; inside `.storybook/`, the `@src/*` alias is also available.

- [Jump to `HtmlInclude.jsx`](#htmlinclude-srcutilshtmlincludejsx)
- [Jump to `validation.js`](#validation-utilities-srcutilsvalidationjs)

| File | Export(s) | Purpose |
| :--- | :--- | :--- |
| [`HtmlInclude.jsx`](#htmlinclude-srcutilshtmlincludejsx) | `default` (`HtmlInclude`) | Renders trusted raw HTML partials inside a configurable wrapper tag. |
| [`validation.js`](#validation-utilities-srcutilsvalidationjs) | `isValidEmail`, `normalizeEmailHref`, `isValidUrl`, `matchesDomain`, `validateHref` | Validates URLs, emails/`mailto:` URIs, relative paths, and domain constraints at runtime and in Storybook Controls. |

---

## `HtmlInclude` (`src/utils/HtmlInclude.jsx`)

Renders a raw HTML string (such as a static `.html` include partial imported into Storybook or a React layout) inside a configurable wrapper element.

### Implementation

```jsx
export default function HtmlInclude({ html, as: Tag = 'div', className }) {
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
```

### Props

| Prop | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `html` | `string` | `undefined` | Raw HTML markup passed to `dangerouslySetInnerHTML={{ __html: html }}`. |
| `as` | `React.ElementType` | `'div'` | Wrapper element tag name or component rendered around the injected HTML. |
| `className` | `string` | `undefined` | CSS class names applied directly to the wrapper element. |

### Usage

#### Default Wrapper (`<div>`)

```jsx
import HtmlInclude from './utils/HtmlInclude.jsx';
import partialHtml from './partial.html';

<HtmlInclude html={partialHtml} />
```

#### Semantic Landmark Wrapper (`<header>` and `<footer>`)

Matches how `.storybook/preview.js` mounts the static header and footer partials around stories:

```jsx
import HtmlInclude from '@src/utils/HtmlInclude.jsx';
import header from '@src/semantics/header/header.html';
import footer from '@src/semantics/footer/footer.html';

<HtmlInclude as="header" html={header} className="global-header" />
<HtmlInclude as="footer" html={footer} className="global-footer" />
```

### Notes & Caveats

- **Trusted markup only:** Because `HtmlInclude` writes directly to `dangerouslySetInnerHTML` without sanitizing, pass only static, repository-controlled HTML partials—never unsanitized user input.
- **No prop forwarding:** Only `html`, `as`, and `className` are read by the component; extra attributes (such as `id`, `role`, or `data-*`) are ignored.
- **File casing:** The component export and import path use PascalCase (`HtmlInclude.jsx`), which matters on case-sensitive Linux build environments.

[Back to top](#utilities-srcutils)

---

## Validation Utilities (`src/utils/validation.js`)

Shared href and email validation helpers used both inside component runtime code and by Storybook's live Controls error highlighting.

### Runtime Exports

| Function | Signature | Behavior |
| :--- | :--- | :--- |
| `isValidEmail` | `(value, { required = false })` | Validates a plain email address or `mailto:` URI (strips query parameters before testing). Returns `true` when empty unless `required` is `true`. |
| `normalizeEmailHref` | `(value)` | Returns a normalized `mailto:` string for valid input, or `""` when empty or invalid. |
| `isValidUrl` | `(value, { required = false, protocols = ['https:', 'http:'] })` | Parses with `new URL()` and checks that `protocol` is in `protocols`. Returns `true` when empty unless `required` is `true`. |
| `matchesDomain` | `(url, domain)` | Verifies that a valid URL's hostname matches `domain` exactly or as a subdomain (`*.domain`). |
| `validateHref` | `(href, { type = 'url', domain = '', allowRelative = false, required = false })` | Generic validator returning `{ valid: boolean, href: string, reason?: string }`. |

### `validateHref` Options

- **`type`** — `'url'` (default), `'email'`, or `'any'` (detects `mailto:` or email addresses automatically, then falls back to URL/relative checks).
- **`domain`** — Optional hostname constraint (such as `'ca.gov'` or `'github.com'`). Subdomains pass automatically.
- **`allowRelative`** — When `true` and `type !== 'email'`, allows values starting with `/`, `./`, `../`, or `#`.
- **`required`** — When `true`, empty or whitespace-only values return `{ valid: false, href: '', reason: 'Href is required.' }`.

### Implementing `validation` in `attributes.json`

Any component or semantic module with an `attributes.json` file gets automatic live validation highlighting in Storybook's Controls panel without modifying `.storybook/preview.js` or `.storybook/manager.js`.

#### Supported Rule Properties

| Key | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `type` | `'url' \| 'email' \| 'any'` | No | Passed to `validateHref` (defaults to `'url'`). |
| `domain` | `string` | No | Restricts URLs to an exact domain or subdomain (for example, `'ca.gov'`). |
| `allowRelative` | `boolean` | No | Allows relative paths (`/about`, `./page`, `../up`, `#top`). |
| `required` | `boolean` | No | Flags empty values as invalid. |
| `itemField` | `string` | No | Valid only when the attribute's `type` is `"array"`. Names the object property inside each array element to validate (for example, `"href"`). |

#### Examples

##### 1. Domain-Scoped External URL (`type: "string"`)

```json
"externalUrl": {
  "label": "External URL",
  "type": "string",
  "priority": 1,
  "category": "Links",
  "description": "Destination URL restricted to a specific domain or subdomain",
  "validation": {
    "type": "url",
    "domain": "ca.gov"
  }
}
```

##### 2. Email or `mailto:` Field (`type: "string"`)

```json
"contactEmail": {
  "label": "Contact Email",
  "type": "string",
  "priority": 2,
  "category": "Contact",
  "description": "Plain email address or mailto: URI",
  "validation": {
    "type": "email"
  }
}
```

##### 3. Array of Link Objects (`type: "array"` with `itemField`)

```json
"links": {
  "label": "Links",
  "type": "array",
  "priority": 3,
  "category": "Links",
  "description": "Array of link objects ({ label, href, title, target })",
  "validation": {
    "type": "any",
    "allowRelative": true,
    "itemField": "href"
  }
}
```

### How Storybook Wiring Works

1. **`.storybook/utils/buildArgTypes.js`** copies `config.validation` onto each generated `argTypes` entry.
2. **`.storybook/preview.js`** stashes sorted `argTypes` by `context.id` inside `argTypesEnhancers`, runs `validateHref` inside `validationDecorator` whenever `args` change, and publishes `{ [controlLabel]: reason }` to `window.parent.__CAWEB_CONTROL_ERRORS__` along with a `caweb:control-errors` event.
3. **`.storybook/manager.js`** matches rows by normalized first-cell label text, outlines all cells of invalid rows in `#b3261e`, and appends the validation reason beneath the row's input.

### Schema Generation & CI Check

After adding or updating `attributes.json` files under `src/components/` or `src/semantics/`, regenerate and verify `schemas/attributes.schema.json`:

```bash
npm run schema:attributes
npm run schema:attributes:check
```

`--check` verifies required `label` and `type` fields, `labels` requiring `options`, `if` operator structure, valid `validation` keys/types, `itemField` requiring `type: "array"`, and schema file drift (exiting with status `1` on any failure).

[Back to top](#utilities-srcutils)
