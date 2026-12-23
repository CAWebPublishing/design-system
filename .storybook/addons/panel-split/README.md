# Split View & Popout Addon (`panel-split`)

`.storybook/addons/panel-split/` lets you open any two registered Storybook panel addons side by side inside a resizable **Split View** tab (`caweb/panel-split/panel`) or pop any panel (including **Split View** itself) out into a separate browser window while keeping full live Storybook context (`useStorybookApi`, `useArgs`, `addons.getChannel()`, and `/__caweb/*` endpoints).

## Files

- `builder.json` — Panel defaults, resize bounds, popout window dimensions, context menu sizing, and known tab labels.
- `styles.js` — Inline style objects and dynamic style helpers reading sizing defaults from `builder.json`.
- `index.jsx` — Registers the context menu, popout portal manager, and hidden-until-open **Split View** tab.

## Setup

Import the addon in `.storybook/manager.js`:

```js
import './addons/panel-split/index.jsx';
```

Restart Storybook and hard-refresh (`Cmd+Shift+R` / `Ctrl+Shift+R`) after changing `.storybook/addons/panel-split/builder.json`, `.storybook/addons/panel-split/styles.js`, or `.storybook/addons/panel-split/index.jsx` since they run inside Storybook's manager bundle.

## Usage

1. **Open a split view.** Right-click any panel tab button (`button[role="tab"]` or `[id^="tabbutton-"]`) and choose a second panel under `Split with…`. Storybook reveals the **Split View** tab and switches straight to it.
2. **Pop out any panel.** Select a panel and click the `↗` button next to Storybook's panel docking control, or right-click its tab and select `↗ Pop out "…"`. This also works for **Split View**. Allow popups for `localhost:<SB_DEV_PORT>` if the browser blocks the first click. The docked panel is hidden while the popup is open.
3. **Switch panels in the popup.** Use the Storybook-style tabs to switch between available panels, including an open **Split View**. Panels stay mounted while you switch tabs.
4. **Dock back or close.** Click the `↙` button (or close the popup window) to return the selected panel to Storybook. Inside the docked **Split View** tab, click `×` to set `open: false`, hide the tab again, and switch back to the left pane's tab.
5. **Switch, swap, and resize panes.** Use the toolbar `<select>` dropdowns to pick panels, click `⇄` to swap sides, and drag the vertical divider bar (`role="separator"`) to resize. Dragging works in both the docked tab and the popped-out window.

## Configuration (`builder.json`)

```json
{
  "panel": {
    "title": "Split View",
    "defaultLeftId": "caweb/attribute-builder/panel",
    "defaultRightId": "caweb/element-builder/panel",
    "defaultRatio": 50
  },
  "resize": {
    "minRatio": 20,
    "maxRatio": 80,
    "dividerWidth": 5
  },
  "popout": {
    "windowName": "caweb-storybook-panel-popout",
    "singleWidth": 860,
    "splitWidth": 1280,
    "height": 820,
    "pollIntervalMs": 300
  },
  "contextMenu": {
    "width": 225,
    "edgePadding": 8,
    "rowHeight": 32,
    "baseHeight": 56
  },
  "knownLabels": {
    "caweb/attribute-builder/panel": "Attribute Builder",
    "caweb/element-builder/panel": "Element Builder",
    "storybook/controls/panel": "Controls",
    "storybook/actions/panel": "Actions",
    "storybook/interactions/panel": "Interactions",
    "caweb/panel-split/panel": "Split View"
  }
}
```

| Section | Keys | Description |
| --- | --- | --- |
| `panel` | `title`, `defaultLeftId`, `defaultRightId`, `defaultRatio` | Tab label and initial split state when `sessionStorage` has no saved entry. |
| `resize` | `minRatio`, `maxRatio`, `dividerWidth` | Percentage clamp bounds (`20`–`80`) and divider bar width in pixels. |
| `popout` | `windowName`, `singleWidth`, `splitWidth`, `height`, `pollIntervalMs` | Target window name, popup dimensions for single vs. split panels, and close-detection interval. |
| `contextMenu` | `width`, `edgePadding`, `rowHeight`, `baseHeight` | Viewport clamping measurements and menu width in pixels. |
| `knownLabels` | `<panelId>: <label>` | Human-readable fallback labels for panels whose `title` is a React function component. |

## How It Works

| Part | ID / Key | Behavior |
| --- | --- | --- |
| Addon ID | `caweb/panel-split` | Registers the context menu, popout manager, and split panel tab. |
| Toolbar extension | `caweb/panel-split/context-menu` | Registered as `types.TOOLEXTRA`; mounts `SplitContextMenu`, `PopoutManager`, and the selected-panel popout button. |
| Split panel tab | `caweb/panel-split/panel` | Registered as `types.PANEL` with `hidden: () => !readSavedSplit().open`. |
| Split event | `caweb/panel-split/open` | Emits `{ open, leftId, rightId, ratio }` to sync split state across components. |
| Popout event | `caweb/panel-split/popout` | Emits `{ panelId, label }` to open or reuse the named popup window and mount via `createPortal`. |
| Storage key | `caweb:panel-split:state` | Persists `{ open, leftId, rightId, ratio }` in `window.sessionStorage`. |

## Implementation Notes

- **Live React portal (`PopoutManager`).** Opens a same-origin popup window, copies manager styles (including CSSOM-inserted rules) and stylesheet links, and mounts the target panel via `createPortal` so hooks, channel events, and dev endpoints stay live. A popup-specific Emotion cache keeps styles generated by panels in the popup, including when switching panes.
- **Panel toolbar button (`PanelPopoutButton`).** Places a shared popout button beside Storybook's panel docking control and opens the currently selected panel. On narrow layouts without a docking control, it appears beside the close control.
- **Popup tabs (`PopoutTabs`).** Uses Storybook's tab components for available panels and docks the currently selected tab, preserving an open Split View.
- **Hook-safe labels (`resolveTitleText`).** Reads string `entry.title` values, `knownLabels` entries from `builder.json`, or humanized panel ID segments instead of invoking function-based `title` components outside React.
- **Isolated pane mounting (`PaneHost`).** Renders each pane through `<PaneHost key="left-<id>" entry={...} active={active} />` without forwarding `key` inside props.
