# Card Component

CAWebPublishing Template card component shared between Storybook and Divi 5.

## Folder Structure
- `card.jsx` — Pure presentational React component (no Storybook or Divi imports).
- `card.html` — Static HTML reference markup for server-side PHP rendering.
- `styles.scss` — Component-specific SCSS overrides (copied to Divi 5 as `style.scss`).
- `attributes.json` — Storybook `argTypes` and Divi 5 conversion hints (`divi`).
- `default-attributes.json` — Default prop values for both Storybook and Divi 5.
- `card.stories.jsx` — Storybook preview stories and Autodocs configuration.

## Divi 5 Conversion Rules
When adding or editing fields in `attributes.json` or `default-attributes.json`:
1. **Keep JSON valid:** Ensure `attributes.json` and `default-attributes.json` contain valid JSON with no JavaScript comments.
2. **Use `divi` metadata hints:** Nest Divi-specific overrides under `"divi"` on any attribute:
   - `"type"` — Override the Divi 5 field component (`"toggle"`, `"richtext"`, `"upload"`, `"select"`, `"text"`, `"color"`).
   - `"group"` — Assign a specific settings group (`"mainStyle"`, `"mainHeader"`, `"mainContent"`, `"mainFooter"`, or `"designCard"`).
   - `"d4"` — Map legacy Divi 4 shortcode attributes (e.g., `"card_layout"`, `"button_text"`) for `conversion-outline.json`.
3. **Follow prop naming conventions:**
   - Prefix visibility toggles with `show*` (e.g., `showImage`, `showTitle`, `showButton`, `showFooter`) and use `'on'` / `'off'` string values.
   - Use `*LinkText` and `*Url` pairs (e.g., `buttonLinkText`, `buttonUrl`) so Divi groups them under a single `button.innerContent` attribute.
   - Use `*HeadingLevel` and `*Color` suffixes (e.g., `titleHeadingLevel`, `titleColor`, `footerColor`) to map into Divi's font decoration settings.
   - Use `*BgColor` (e.g., `contentBgColor`) to map into Divi's background decoration settings.
4. **Use `if` for conditional fields:** Add `"if": { "arg": "showTitle", "eq": "on" }` to automatically generate Divi 5 conditional visibility rules in `Settings/content.jsx` and `Settings/design.jsx`.
5. **Keep `card.jsx` stateless:** Rely only on flat props with defaults matching `default-attributes.json` so Divi 5's `edit.jsx` can wrap and render it directly.
