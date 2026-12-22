# CAWebPublishing Design System — Bootstrap 5.3+ Architecture

This directory (`src/styles/bootstrap/`) houses the customized **Bootstrap 5.3+** foundation for the **CAWebPublishing Design System**. Rather than importing the entire stock Bootstrap bundle or scattering overrides across components, this setup separates zero-CSS tokens/mixins (`_core.scss`) from compiled core layout/backend styles (`index.scss`), allowing individual UI components to stay modular and lightweight.

---

## Directory Structure

```text
src/styles/
├── index.scss                  # Main stylesheet entry point (forwards google-fonts + bootstrap/index)
├── _google-fonts.scss          # Variable-weight Public Sans @font-face declarations
└── bootstrap/
    ├── _core.scss              # Pure Sass functions, tokens, maps & mixins (zero emitted CSS)
    ├── _variables.scss         # Custom brand colors, social colors, grays, breakpoints & utility tokens
    ├── _variables-dark.scss    # Dark-mode Bootstrap variable overrides ($body-color-dark)
    ├── index.scss              # Compiled core CSS (root, reboot, type, grid, shared backend UI, helpers & utilities)
    └── utils/
        ├── _maps.scss          # Custom color shade scales ($colors) & $theme-colors merges
        ├── _mixins.scss        # Custom design system mixins (outline, social-media)
        └── _utilities.scss     # :root CSS custom properties & Bootstrap Utilities API extensions
```

---

## Summary of Customizations & Improvements

### 1. Zero-CSS Core vs. Compiled Core Split (`_core.scss` vs. `index.scss`)
* **What changed:** Separated Bootstrap functions, custom variables, dark-mode variables, maps, and mixins into `_core.scss`, while `index.scss` compiles `:root`, `reboot`, `type`, `images`, `containers`, `grid`, shared backend UI modules (`tables`, `forms`, `buttons`, `transitions`, `breadcrumb`, `pagination`, `progress`, `list-group`, `close`, `toasts`, `modal`, `tooltip`, `popover`, `spinners`, `offcanvas`, `placeholders`), `helpers`, and the `utilities/api`.
* **Why it improves the system:** Individual components (such as `src/components/card/styles.scss`) import `@import 'bootstrap/core';` alongside only the specific Bootstrap component partial they need (e.g., `@import 'bootstrap/scss/card';`). Components get full access to design tokens, color maps, and mixins without duplicating `:root`, `reboot`, or utility classes in every component stylesheet.

### 2. Brand, Social Media & Gray Color Architecture (`_variables.scss` & `utils/_maps.scss`)
* **Core Brand Palette (`$custom-colors`):** Added `$main` (`#046b99`), `$alt` (`#eef8fb`), `$highlight` (`#fdb81e`), and `$standout` (`#323a45`), merged into `$theme-colors` so `.btn-main`, `.btn-alt`, `.btn-highlight`, `.btn-standout`, and `--bs-*-rgb` variables generate automatically.
* **Custom Shade Scales (`$colors`):** Generated `-light` (`tint-color` 20%), `-lighter` (40%), `-lightest` (60%), `-dark` (`darken` 4%), `-darker` (7%), and `-darkest` (14%) shades for every brand color in `utils/_maps.scss`, exposing `:root` variables such as `--bs-main-darker` without inflating button/alert component CSS.
* **Social Media Palette (`$social-media-colors`):** Added 12 network tokens (`$facebook`, `$twitter`, `$googleplus`, `$flickr`, `$linkedin`, `$instagram`, `$snapchat`, `$youtube`, `$pinterest`, `$vimeo`, `$email`, `$github`) and merged them into `$theme-colors`.
* **Expanded Gray Scale (`$grays`):** Overrode Bootstrap's `$grays` map with `$gray-50` (`#fafafa`) and `$gray-75` (`#f3f3f4`) through `$gray-900` (`#3b3a48`).

### 3. Dark Mode Overrides (`_variables-dark.scss`)
* **What changed:** Added `_variables-dark.scss` (loaded before `bootstrap/scss/variables-dark` in `_core.scss`) with `$body-color-dark: #FFF !default;`.
* **Why it improves the system:** Keeps dark-mode token overrides isolated and maintainable as dark-theme components expand.

### 4. Typography, Breakpoints & Component Defaults (`_variables.scss` & `_google-fonts.scss`)
* **Typography:** Configured `"Public Sans"` as the primary sans-serif stack (`$font-size-base: 1.125rem`), loaded via variable-weight `@font-face` rules in `src/styles/_google-fonts.scss`, plus `$ratio: 0.1vw` and `$headings-margin-bottom: 0` / `$headings-font-weight: 700`.
* **Explicit Breakpoint Tokens:** Added `$breakpoint-xs` (`0`) through `$breakpoint-xxl` (`1400px`) mapped into `$grid-breakpoints`.
* **Component & Accessibility Tokens:** Configured `$spacer` (`1rem`), `$dropdown-item-padding-*`, `$nav-link-*` (using `$main` and `var(--bs-main-darker)`), `$card-title-spacer-y: 0`, and `$outline-default-*` (`solid`, `#0D81CE`).

### 5. Custom Mixins (`utils/_mixins.scss`)
* **`@include outline($size, $color: $outline-default-color)`:** Applies consistent, high-contrast `:focus-visible` outlines across interactive controls.
* **`@include social-media($hover: true)`:** Styles `.ca-gov-icon-#{$social}` and `.ca-gov-icon-share-#{$social}` elements using `$social-media-colors` with optional `darken($color, 10%)` hover/focus states.

### 6. Custom Utilities & `:root` Tokens (`utils/_utilities.scss`)
* **Single-Source Token Lists:** Utility value lists (`$custom-rotations`, `$custom-alignments`, `$custom-rounded-values`, `$custom-text-decoration-styles`, `$custom-cursors`, `$custom-sizing-values`, `$custom-min-vw-values`, `$custom-min-vh-values`) live in `_variables.scss` and are registered cleanly in `utils/_utilities.scss`.
* **Generated Utility Classes:**
  * **Color Shades & Grays:** `.text-*`, `.bg-*`, and `.border-*` for all custom brand shades (`main-light`..`main-darkest`, etc.) and `gray-50`–`gray-900` (plus `:root` `--caweb-*` and `--bs-gray-50` / `--bs-gray-75` properties) without generating unused `.btn-gray-*` or `.alert-gray-*` rules.
  * **Rotation:** `.rotate-90`, `.rotate-180`, `.rotate-270`.
  * **Vertical Alignment:** `.align-sub`, `.align-super`.
  * **Percentage Border Radius:** `.rounded-25`, `.rounded-50`, `.rounded-75`, `.rounded-100`.
  * **Text Decoration Style:** `.text-decoration-dotted`, `.text-decoration-solid`, `.text-decoration-dashed`, `.text-decoration-wavy` (using `text-decoration-style` so it composes with `.text-decoration-underline`).
  * **Font Sizes:** `.fs-7`, `.fs-sm`, `.fs-md`, `.fs-lg` linked to `$font-size-sm`, `$font-size-base`, and `$font-size-lg`.
  * **Cursors:** `.cursor-default`, `.cursor-pointer`, `.cursor-grab`, `.cursor-crosshair`.
  * **Sizing & Viewport Sizing:** `.w-0`, `.w-33`, `.w-66`, `.h-0`, `.h-33`, `.h-66`, `.min-vw-0`, `.min-vw-33`, `.min-vw-66`, `.min-vh-0`, `.min-vh-33`, `.min-vh-66`.

### 7. Documentation Markers (`scss-docs`)
* Every variable group, color map, mixin, and utility block is wrapped in `// scss-docs-start <name>` and `// scss-docs-end <name>` comments so Storybook MDX pages or doc generators can extract live source blocks directly.

---

## How to Extend the Bootstrap Layer

### Adding a New Component Stylesheet
1. Create `styles.scss` inside your component folder (e.g., `src/components/<component>/styles.scss`).
2. Import `'bootstrap/core'` (resolved automatically via `sassOptions.loadPaths` in `webpack.config.js`), followed by only the Bootstrap component partial(s) your component needs:
   ```scss
   // src/components/accordion/styles.scss
   @import 'bootstrap/core';
   @import 'bootstrap/scss/accordion';

   // Component-specific overrides below
   ```
3. Import `./styles.scss` at the top of your component's `.jsx` file (`import './styles.scss';`).

### Adding or Overriding Bootstrap Variables
1. Open `src/styles/bootstrap/_variables.scss` (or `_variables-dark.scss` for dark-mode tokens).
2. Add your variable with `!default` before `bootstrap/scss/variables` loads, wrapped in `scss-docs` comments:
   ```scss
   // scss-docs-start accordion-variables
   $accordion-border-radius: 0.25rem !default;
   // scss-docs-end accordion-variables
   ```
   *(Because `_core.scss` imports `_variables.scss` before `bootstrap/scss/variables`, no manual forwarding in `index.scss` is needed.)*

### Adding a New Custom Utility Class
1. Define the value map or space-separated value list in Section 6 of `src/styles/bootstrap/_variables.scss`:
   ```scss
   $custom-opacity-values: (
     10: 0.1,
     90: 0.9,
   ) !default;
   ```
2. Register or merge it inside `src/styles/bootstrap/utils/_utilities.scss` under `$utilities` using `map-merge()` and `map-get()`, wrapped in `// scss-docs-start` and `// scss-docs-end`.

### Adding a New Custom Mixin
1. Open `src/styles/bootstrap/utils/_mixins.scss`.
2. Add your `@mixin` below `@import 'bootstrap/scss/mixins';` (where all `_variables.scss` tokens and Bootstrap functions/mixins are already in scope), wrapped in `// scss-docs-start` and `// scss-docs-end`.

### Promoting a Component to the Global Core Bundle
If a Bootstrap partial is needed across general WordPress admin screens or global rich-text content rather than a single React component, add `@import 'bootstrap/scss/<partial>';` to Section 3 of `src/styles/bootstrap/index.scss` (above `@import 'bootstrap/scss/helpers';`) and remove the duplicate import from individual component `styles.scss` files.
