# Footer (`src/semantics/footer`)

The **Footer** semantic component implements the **CAWebPublishing Design System** global site footer (`footer.global-footer`). It renders the CA.gov badge link, primary footer navigation links (with an empty-menu fallback), optional social media icon links, the copyright bar, and a smooth-scrolling **Back to top** button.

## Directory Structure

```text
src/semantics/footer/
├── README.md                   # Footer architecture & usage guide
├── footer.jsx                  # Main <footer className="global-footer"> component
├── footer.html                 # Static HTML include partial
├── footer.stories.jsx          # Storybook stories & conditional Controls configuration
├── styles.scss                 # Desktop footer & keywords styles
├── social-platforms.json       # Supported social platform labels, domains & default hrefs
├── attributes.json             # Footer attribute schema, priorities, conditions & validation rules
├── default-attributes.json     # Footer default prop values
└── controls/
    ├── _mobile-controls.scss   # Responsive mobile breakpoint overrides (< $breakpoint-lg)
    ├── _return-top.scss        # Fixed Back to top button styles & slide-in transition
    └── return-top.js           # Scroll visibility toggle (.visible) & smooth scroll handler
```

## Controls (`controls/`)

- **`_mobile-controls.scss`** — Stacks `.d-flex` and `.footer-links` vertically below `$breakpoint-lg` and aligns `.social-share-links` on smaller viewports.
- **`_return-top.scss`** — Positions `.return-top` fixed off-screen (`right: -100px`) and slides it into view (`right: 0; visibility: visible`) when `.visible` is applied.
- **`return-top.js`** — Attaches a passive window scroll listener (`window.scrollY > 300`) and delegated click handler (`window.scrollTo({ top: 0, behavior: 'smooth' })`), initialized automatically by both `footer.jsx` and `src/scripts/index.js`.

## Attributes

| Attribute | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `footerLinks` | `array` | `[]` | Array of link objects: `{ label, href, title, target }`. Renders `"There Is No Navigation Menu Set"` when empty. |
| `socialMediaLinks` | `array` | `[]` | Array of social platform objects: `{ platform, href, target }`. Supported platforms: `email`, `facebook`, `github`, `instagram`, `linkedin`, `x`, `youtube`. |

### Supported Social Platforms (`social-platforms.json`)

| Key | Label | Domain | Icon Class | Supports `target` |
| :--- | :--- | :--- | :--- | :--- |
| `email` | Email | `""` | `ca-gov-icon-email` | No |
| `facebook` | Facebook | `facebook.com` | `ca-gov-icon-facebook` | Yes (`_blank` / `_self`) |
| `github` | GitHub | `github.com` | `ca-gov-icon-github` | Yes (`_blank` / `_self`) |
| `instagram` | Instagram | `instagram.com` | `ca-gov-icon-instagram` | Yes (`_blank` / `_self`) |
| `linkedin` | LinkedIn | `linkedin.com` | `ca-gov-icon-linkedin` | Yes (`_blank` / `_self`) |
| `x` | X | `x.com` | `ca-gov-icon-x` | Yes (`_blank` / `_self`) |
| `youtube` | YouTube | `youtube.com` | `ca-gov-icon-youtube` | Yes (`_blank` / `_self`) |

## Validation Behavior

`footer.jsx` validates links at runtime using `validateHref` from `../../utils/validation.js` (relative import so published npm consumers do not depend on bundler aliases):

- **`footerLinks`** — Validated with `{ type: 'any', allowRelative: true }`, permitting `http(s)` URLs, email/`mailto:` values, and relative paths (`/`, `./`, `../`, `#`).
- **`socialMediaLinks`** — Validated with `{ type: isEmail ? 'email' : 'url', domain: platform.domain }`. Valid `email` values normalize to `mailto:` and omit `target`.
- **Invalid links** — Render with `href=""`, `data-invalid="true"`, and `aria-invalid="true"`, and log a `console.warn` outside production.

In Storybook, `attributes.json` also declares matching `validation` rules (`itemField: "href"` for `footerLinks`, `type: "email"` for `emailHref`, and domain-scoped `type: "url"` rules for each social `*Href` control). See [`src/utils/README.md`](../../utils/README.md) for the full rule specification.

## Usage

### React / JSX

```jsx
import Footer from './semantics/footer/footer';

<Footer
  footerLinks={[
    { label: 'Conditions of Use', href: '/conditions-of-use' },
    { label: 'Privacy Policy', href: '/privacy-policy' },
    { label: 'Accessibility', href: '/accessibility' },
    { label: 'Sitemap', href: '/sitemap' },
  ]}
  socialMediaLinks={[
    { platform: 'github', href: 'https://github.com', target: '_blank' },
    { platform: 'email', href: 'mailto:info@example.ca.gov' },
    { platform: 'facebook', href: 'https://facebook.com', target: '_blank' },
  ]}
/>
```

### Storybook Stories (`footer.stories.jsx`)

`footer.stories.jsx` uses `buildArgTypes` and `buildArgs` from `.storybook/utils/buildArgTypes.js` to order category groups by `priority` (`1` `Footer` through `8` `YouTube`), render multi-select checkboxes for `socialMediaLinks`, and toggle each platform's `URL` and `Target` controls via `"if": { "arg": "socialMediaLinks", "includes": "<platform>" }`:

- **`Footer`** — Default footer with the empty navigation fallback and interactive Controls.
- **`WithLinksAndSocial`** — Populated footer links alongside Email, Facebook, and GitHub icons.
- **`InvalidLinksTest`** — Deliberately passes an invalid `footerLinks` entry (`not a valid url`), an invalid email (`invalid-email`), and a mismatched Facebook domain (`https://google.com`) to verify both DOM invalid attributes and Storybook's live red control-row highlighting.
