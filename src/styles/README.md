# CAWebPublishing Design System — Styles Architecture

This directory contains the global stylesheet architecture for the **CAWebPublishing Design System**, built on **Bootstrap 5.3+**, **Public Sans**, **Windows High Contrast (`forced-colors`)** accessibility enhancements, and **Animate.css**.

## Directory Structure

```text
src/styles/
├── index.scss              # Main global stylesheet entry point
├── _google-fonts.scss      # Public Sans variable @font-face declarations
├── README.md               # Top-level stylesheet architecture guide
├── bootstrap/              # Customized Bootstrap 5.3+ foundation & core tokens
│   ├── README.md           # Detailed Bootstrap customization & extension guide
│   ├── _core.scss          # Zero-CSS-output tokens, maps, and mixins for components
│   ├── _variables.scss     # Brand colors, social colors, grays, breakpoints & utility maps
│   ├── _variables-dark.scss# Dark mode variable overrides
│   ├── index.scss          # Global Bootstrap core layout, primitives & utilities API
│   └── utils/
│       ├── _maps.scss      # Custom shade & $theme-colors map merges
│       ├── _mixins.scss    # Custom design system mixins (outline, social-media)
│       └── _utilities.scss # Custom :root tokens & utility API extensions
└── theme/
    └── _dark.scss          # [data-bs-theme="dark"] component & layout overrides
```

## Entry Point Load Order (`src/styles/index.scss`)

`src/styles/index.scss` assembles the global stylesheet in a deliberate cascade order:

1. **`@forward 'google-fonts';`** — Emits `Public Sans` variable `@font-face` rules (`100`–`900`, normal and italic) at the top of the compiled CSS so fonts are discovered immediately.
2. **`@forward 'bootstrap/index';`** — Loads `bootstrap/core`, custom utilities, Bootstrap's core layout/primitives (`root`, `reboot`, `type`, `images`, `containers`, `grid`, `tables`, `forms`, `buttons`, `transitions`, backend/shared UI modules), `helpers`, and the `utilities/api`.
3. **`@use 'theme/dark';`** — Applies `[data-bs-theme="dark"]` component and layout overrides on top of Bootstrap's base styles. Uses `@use` rather than `@forward` because `theme/_dark.scss` internally imports `bootstrap/core`, preventing duplicate variable forwarding collisions with `bootstrap/index`.
4. **`@forward 'bootstrap-forced-colors-css/css/bootstrap-forced-colors.css';`** — Adds `@media (forced-colors: active)` accessibility fixes for Windows High Contrast mode after base Bootstrap rules.
5. **`@forward 'animate.css';`** — Appends `animate__*` utility classes, `--animate-*` custom properties, and `@keyframes` animations at the end of the stylesheet.

The `caweb-components` block then imports component styles, including `@import '../components/panel/styles';`, so they are included in each compiled color scheme.

## Consuming Styles in Components

* **Global Bundle (Storybook, WordPress, Divi 5):** Import `src/styles/index.scss` once at the application or preview entry point.
* **Per-Component Stylesheets (`src/components/<name>/styles.scss`):** Do **not** import `src/styles/index.scss` inside individual components (that would duplicate `:root`, `reboot`, and utilities). Instead, import `@import 'bootstrap/core';` alongside only the component-specific Bootstrap partial you need:

```scss
@import 'bootstrap/core';
@import 'bootstrap/scss/card';

// Component-specific styles using $main, $gray-*, @include outline(), etc.
```

## Adding New Themes or Global Partials

1. Create a new partial inside `src/styles/theme/` (for example, `src/styles/theme/_high-contrast.scss`).
2. Add `@import 'bootstrap/core';` at the top if the partial needs design system variables or mixins.
3. Load it in `src/styles/index.scss` using `@use 'theme/<name>';` (wrapped in `// scss-docs-start` and `// scss-docs-end` markers) right after `@forward 'bootstrap/index';`.
4. For more details on adding variables, utility classes, or mixins, see [`src/styles/bootstrap/README.md`](./bootstrap/README.md).
