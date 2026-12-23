# SCSS Builder

The SCSS Builder opens the current component or semantic directory's existing
`styles.scss`. Enter another directory and select **Load** to change targets.
The structured editor applies selector and declaration changes to the SCSS
draft; the text editor provides access to the entire stylesheet, including
imports, nesting, mixins, variables, and comments. Structured edits preserve
other constructs and add `scss-docs` markers when needed. When editing text,
keep imports and wrap added or edited sections in `scss-docs` markers.

New documentation markers use `namespace-component-description`. The description
is derived from the selector, lowercased and converted to hyphen-separated words,
without repeating the component prefix. For example, a loaded `profilebanner`
stylesheet gets `caweb-profilebanner-title` for `.profilebanner .title`,
`caweb-profilebanner-hover` for `.profilebanner:hover`, and
`caweb-profilebanner-root` for `.profilebanner`.

Duplicate names receive `-2`, `-3`, and so on. The same naming applies when
structured edits wrap an unmarked section; when the section is an enclosing
at-rule, its name and parameters supply the description instead. Existing markers
are preserved, including manually chosen semantic names. Changing the target
input without loading it does not change the loaded stylesheet's marker names.

## Nesting and rule order

Selecting an existing rule shows its current SCSS block read-only and leaves
**Nested selector** and declaration fields blank. Enter a selector relative to
that parent, such as `.title`, `&:hover`, or `> .icon`, then select **Add nested rule**.
The child is appended inside the selected parent without replacing its declarations
or existing children. The parent stays selected and the fields clear, ready for
another nested rule.

To change the parent itself, select **Edit selected rule**. This fills the selector
and declarations for editing; **Apply rule** updates that rule.
**Back to adding nested rules** returns to the blank child fields.
Selecting **New rule** creates a top-level rule instead.

Structured **Add rule** and **Apply rule** convert single flat descendant and
combinator selectors into nested SCSS at the rule's existing position. For example:

```scss
.card {
  .title {
    &:hover {
      color: red;
    }
  }
}
```

This is the nested form of `.card .title:hover`. Generated nesting uses two-space
indentation and retains declaration order, `!important`, comments, variables, and
existing child rules. New top-level rules stay at the end of the draft; new nested
rules stay at the end of the selected parent; edited rules stay in place.
The builder never moves an existing rule into an earlier matching parent block,
so existing compiled selector specificity and cascade order are preserved.

Existing `&` selectors, comma-separated selector lists, selectors containing
comments, and Sass interpolation or variable-based selectors remain as authored.
The builder does not regroup these forms. Existing documentation markers remain
intact. Full-text edits are saved as authored rather than automatically restructured.

The output pane and saved file contain SCSS. Live preview compiles that same draft
to CSS for the browser; saving validates it before writing.

The editable **Generated Output Preview** shares the other builders' preview
styling. Its layout places the structured editor beside the preview in wide
panels and stacks them in narrow panels. The `layout` settings in `builder.json`
control the breakpoint and structured-editor width.
Each declaration displays Property, Value, and `!important` on separate rows.
Property and Value use the full available width; the remove action sits beside
`!important`.

With **Live preview** enabled, valid unsaved changes replace the main Storybook
stylesheet and any separately loaded copies of the target component stylesheet
in the canvas. Saved target styles are temporarily disabled, so removed declarations
do not remain active. Draft CSS is placed after the other stylesheets; unrelated
component styles remain enabled. Newly inserted stylesheets from hot reload are
handled while the preview is active. Clearing the preview restores each saved
stylesheet's original media setting.

Invalid SCSS displays an error and restores the saved preview.
The preview compiles the main Sass entry with the draft substituted;
if the component is not imported there, its draft is appended for the preview.
Changes are not written until **Save** is selected. Saving validates the Sass
and refuses to overwrite a file that has changed since it was loaded. Reload to
resolve a conflict, after copying any draft you want to keep.

The addon uses the configuration in `builder.json`, shared Storybook styles and
events, and the development-only `/__caweb/scss` middleware. It requires an
existing regular `styles.scss` under `src/components` or `src/semantics`.
Restart Storybook after installing dependencies or changing addon configuration.
