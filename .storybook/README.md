# Storybook Setup

Storybook configuration for the design system, covering category sorting, conditional controls, global layout styles, live validation errors, and both custom builder panels.

## Quick Links

- [Layout](#layout)
- [Server Config](#server-config)
- [Control Helpers](#control-helpers)
- [Dev APIs](#dev-apis)
- [Builder Panels](#builder-panels)
- [Preview & Manager](#preview--manager)

## Layout

```text
.storybook/
├── main.js
├── manager.js
├── middleware.js
├── preview.js
├── addons/
│   ├── attribute-builder/
│   │   ├── README.md
│   │   ├── builder.json
│   │   ├── formModel.js
│   │   ├── index.jsx
│   │   ├── sections.jsx
│   │   └── styles.js
│   └── element-builder/
│       ├── README.md
│       ├── builder.json
│       ├── index.jsx
│       ├── livePreviewDecorator.jsx
│       └── treeModel.js
└── utils/
    ├── attributesApi.js
    ├── buildArgTypes.js
    └── elementsApi.js
```

[Back to top](#storybook-setup)

## Server Config

- `main.js` sets up React Webpack 5, story globs, addons, static files, and lazy-loads `../webpack.config.js` inside `webpackFinal` so native `.node` files stay out of config bundling.
- `middleware.js` attaches `registerAttributesMiddleware(router)` and `registerElementsMiddleware(router)` onto Storybook's dev server.
- Restart Storybook and hard-refresh the browser after editing `main.js`, `manager.js`, `middleware.js`, `utils/attributesApi.js`, `utils/elementsApi.js`, or files under `addons/`.

[Back to top](#storybook-setup)

## Control Helpers

- `utils/buildArgTypes.js` exposes `applyPriorityOrder`, `buildArgTypes`, and `buildArgs`.
- Root `attrs` stays excluded from control rows, display names read `label ?? name`, and object or `false` `control` values pass through intact.
- Lowest positive `priority` per category prepends invisible `\u200B` characters to `table.category`, keeping groups sorted without splitting headers.
- Array `includes` rules map onto hidden `__<arg>_includes_<value>` mirror booleans driven by `truthy: true`.

[Back to top](#storybook-setup)

## Dev APIs

- `utils/attributesApi.js` handles `GET`, `POST`, `PUT` (key reordering with root `attrs` kept first), and `DELETE` on `/__caweb/attributes` (with `Cache-Control: no-store` and `divi.d4` accepting a `string`, `string[]`, or `{ name, expand }` object), plus `POST /__caweb/schema` for schema regeneration.
- `utils/elementsApi.js` handles `GET` and `POST` on `/__caweb/elements` (with `Cache-Control: no-store` and `attributeKeys` included in responses) to load and write `elements.json`, `<slug>.html`, and `<slug>.jsx`, compiling root and per-attribute `attrs` rules from `attributes.json`, `tagBind` / `data-tag-bind`, and validated `htmlAttrs` with `{{attrKey}}` interpolation.
- Both modules restrict file reads and writes to `src/components` and `src/semantics`.

[Back to top](#storybook-setup)

## Builder Panels

- `addons/attribute-builder/` registers the Attribute Builder tab configured via `builder.json` and emits `caweb/attributes/updated` after saves, deletes, and reorders (see `addons/attribute-builder/README.md` and `schemas/README.md`).
- `addons/element-builder/` registers the Element Builder tab (`caweb/element-builder/panel`) to edit nested HTML nodes (`tag`, `tagBind`, `attrs`, `htmlAttrs`, `bind`, `text`, `children`), sync bound tag and text values two-way with Controls via `useArgs()`, refresh attribute keys on `caweb/attributes/updated`, reorder siblings (`↑` / `↓`), preview `.html` and `.jsx`, and broadcast unsaved trees (see `addons/element-builder/README.md`).

[Back to top](#storybook-setup)

## Preview & Manager

- `preview.js` loads base and chrome styles, disables automatic control sorting (`sort: 'none'`), caches sorted `argTypes` by `context.id`, syncs `__*_includes_*` args, dispatches `validateHref` results to `window.parent.__CAWEB_CONTROL_ERRORS__`, wraps stories in static chrome unless `parameters.noChrome` is set, and runs `elementBuilderPreviewDecorator` for `caweb/element-builder/preview` and `caweb/element-builder/preview-clear`.
- `manager.js` imports both builder panels and observes Controls tables (`thead` containing `Name` and `Control`) to apply full-width fixed rows, CSS flex `order` (`priority * 1000 + rowIndex`), and `#b3261e` error highlights with inline messages.

[Back to top](#storybook-setup)
