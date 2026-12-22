# Split View Addon (`panel-split`)

`.storybook/addons/panel-split/index.jsx` lets you open any two registered Storybook panel addons side by side inside a resizable **Split View** tab (`caweb/panel-split/panel`)—for example, **Attribute Builder** on the left and **Element Builder** on the right.

## Setup

Import the addon in `.storybook/manager.js`:

```js
import './addons/panel-split/index.jsx';
```

Restart Storybook and hard-refresh (`Cmd+Shift+R` / `Ctrl+Shift+R`) after changing files under `.storybook/addons/panel-split/` since it runs in Storybook's manager bundle.

## Usage

1. **Open a split view.** Right-click any panel tab button (`button[role="tab"]` or `[id^="tabbutton-"]`) and pick the second panel from the `Split "…" with…` menu. Storybook reveals the **Split View** tab and switches straight to it.
2. **Switch panels.** Use the left and right `<select>` dropdowns in the top toolbar to change either pane to any other registered `types.PANEL` addon.
3. **Swap sides.** Click `⇄` between the two dropdowns to swap `leftId` and `rightId`.
4. **Resize panes.** Drag the vertical divider bar (`role="separator"`) left or right. Width is clamped between `20%` and `80%` (default `50%`).
5. **Close and hide.** Click `×` on the right side of the toolbar. This sets `open: false`, hides the **Split View** tab again, and selects the left pane's tab. Press `Escape` or click outside to dismiss the right-click menu without opening a split.

## How It Works

| Part | ID / Key | Behavior |
| --- | --- | --- |
| Addon ID | `caweb/panel-split` | Registers both the toolbar menu listener and the split panel tab. |
| Context menu entry | `caweb/panel-split/context-menu` | Registered as `types.TOOLEXTRA`; listens for `contextmenu` events on panel tab buttons and lists all other registered panels via `addons.getElements(types.PANEL)`. |
| Split panel tab | `caweb/panel-split/panel` | Registered as `types.PANEL` with `hidden: () => !readSavedSplit().open`, so it stays hidden until opened from the context menu. |
| Channel event | `caweb/panel-split/open` | Emits `{ open, leftId, rightId, ratio }` to sync the open state and selected pane IDs between `SplitContextMenu` and `SplitViewPanel`. |
| Storage key | `caweb:panel-split:state` | Stored in `window.sessionStorage` with `{ open, leftId, rightId, ratio }` so layout state survives refreshes in the same browser tab. |

## Implementation Notes

- **Hook-safe labels (`resolveTitleText`).** Reads string `entry.title` values, `KNOWN_LABELS`, or humanized panel ID segments instead of calling function-based `title` components (like `AttributeBuilderTitle`) outside React. Trailing numeric count badges are stripped when matching right-clicked tab buttons by text.
- **Isolated pane mounting (`PaneHost`).** Each pane renders through `<PaneHost key="left-<id>" entry={...} active={active} />` so switching panels resets React hook state cleanly without forwarding `key` inside props. Both panes receive `active={true}` while **Split View** is active, keeping channel events (`caweb/attributes/updated`) and Element Builder's live preview working side by side.
