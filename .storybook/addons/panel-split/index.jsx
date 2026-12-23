// .storybook/addons/panel-split/index.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, StatelessTab, StatelessTabList, StatelessTabPanel, StatelessTabsView } from 'storybook/internal/components';
import { addons, types, useStorybookApi } from 'storybook/manager-api';
import { CacheProvider, createCache } from 'storybook/theming/emotion';
import builderConfig from './builder.json';
import {
  contextMenuStyle,
  contextMenuHeaderStyle,
  contextMenuItemStyle,
  contextMenuDividerStyle,
  panelRootStyle,
  toolbarStyle,
  toolbarSelectStyle,
  toolbarButtonStyle,
  panesRowStyle,
  leftPaneStyle,
  dividerStyle,
  rightPaneStyle,
  popoutNoticeStyle,
} from './styles.js';

const ADDON_ID = 'caweb/panel-split';
const PANEL_ID = `${ADDON_ID}/panel`;
const OPEN_SPLIT_EVENT = `${ADDON_ID}/open`;
const OPEN_POPOUT_EVENT = `${ADDON_ID}/popout`;
const STORAGE_KEY = 'caweb:panel-split:state';

const PANEL_TITLE = builderConfig.panel?.title || 'Split View';
const KNOWN_LABELS = builderConfig.knownLabels || {};
const MIN_RATIO = builderConfig.resize?.minRatio ?? 20;
const MAX_RATIO = builderConfig.resize?.maxRatio ?? 80;
const POPOUT_WINDOW_NAME =
  builderConfig.popout?.windowName || 'caweb-storybook-panel-popout';
const POPOUT_SINGLE_WIDTH = builderConfig.popout?.singleWidth ?? 860;
const POPOUT_SPLIT_WIDTH = builderConfig.popout?.splitWidth ?? 1280;
const POPOUT_HEIGHT = builderConfig.popout?.height ?? 820;
const POPOUT_POLL_MS = builderConfig.popout?.pollIntervalMs ?? 300;
const MENU_OFFSET_X = (builderConfig.contextMenu?.width ?? 225) + 10;
const MENU_ROW_HEIGHT = builderConfig.contextMenu?.rowHeight ?? 32;
const MENU_BASE_HEIGHT = builderConfig.contextMenu?.baseHeight ?? 56;

const DEFAULT_SPLIT = {
  open: false,
  leftId: builderConfig.panel?.defaultLeftId || 'caweb/attribute-builder/panel',
  rightId: builderConfig.panel?.defaultRightId || 'caweb/element-builder/panel',
  ratio: builderConfig.panel?.defaultRatio ?? 50,
};

function resolveTitleText(rawTitle, id, domLabel = '') {
  if (typeof rawTitle === 'string' && rawTitle.trim()) {
    return rawTitle.trim();
  }
  if (domLabel && domLabel.trim()) {
    return domLabel.trim();
  }
  if (KNOWN_LABELS[id]) {
    return KNOWN_LABELS[id];
  }
  const parts = String(id || '').split('/').filter(Boolean);
  const raw = parts.length >= 2 ? parts[parts.length - 2] : id;
  return String(raw)
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getRegisteredPanels({ includeSplit = false } = {}) {
  const map = addons.getElements(types.PANEL) || {};
  return Object.entries(map)
    .filter(([id]) => includeSplit || id !== PANEL_ID)
    .map(([id, entry]) => ({
      id,
      entry,
      label: resolveTitleText(entry?.title, id),
    }));
}

function getPopoutPanels(api, includeSplit) {
  const story = api.getCurrentStoryData();
  const parameters = story?.parameters;
  return getRegisteredPanels({ includeSplit }).filter(({ entry }) => {
    if (story && story.type !== 'story') return true;
    if (entry.paramKey && parameters?.[entry.paramKey]?.disable) return false;
    return entry.disabled !== true &&
      !(typeof entry.disabled === 'function' && entry.disabled(parameters));
  });
}

function resolvePopoutSelection(panels, selectedPanel) {
  return panels.find((panel) => panel.id === selectedPanel)?.id || panels[0]?.id || selectedPanel;
}

function matchPanelByTabButton(btn, panels) {
  const domId = btn.getAttribute('id') || '';
  const controls = btn.getAttribute('aria-controls') || '';
  const text = (btn.textContent || '').replace(/\d+$/, '').trim().toLowerCase();

  return (
    panels.find(
      (p) =>
        (domId && domId.includes(p.id)) ||
        (controls && controls.includes(p.id))
    ) ||
    panels.find((p) => p.label.toLowerCase() === text) ||
    null
  );
}

function readSavedSplit() {
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (parsed && typeof parsed.leftId === 'string' && typeof parsed.rightId === 'string') {
      return {
        ...DEFAULT_SPLIT,
        ...parsed,
        open: Boolean(parsed.open),
      };
    }
  } catch {
    // Ignore storage read errors.
  }
  return { ...DEFAULT_SPLIT };
}

function writeSavedSplit(next) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage write errors.
  }
}

function isDockedPanelVisible(api) {
  const layoutState = api.getLayoutState?.();
  if (typeof layoutState?.showPanel === 'boolean') {
    return layoutState.showPanel;
  }
  const currentState = api.getCurrentState?.();
  if (typeof currentState?.layout?.showPanel === 'boolean') {
    return currentState.layout.showPanel;
  }
  const el = document.getElementById('storybook-panel-root');
  if (!el || el.hidden) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function setDockedPanelVisible(api, visible) {
  if (typeof api.setOptions === 'function') {
    api.setOptions({ showPanel: visible });
  }
  if (typeof api.togglePanel === 'function' && isDockedPanelVisible(api) !== visible) {
    api.togglePanel(visible);
  }
}

function syncHeadStyles(sourceDoc, targetDoc) {
  targetDoc.head.querySelectorAll('[data-caweb-copied-style]').forEach((el) => el.remove());
  sourceDoc.head.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
    const clone = targetDoc.importNode(node, true);
    // Emotion can insert rules through CSSOM without updating the style element's text.
    if (node.tagName === 'STYLE' && node.sheet?.cssRules.length) {
      clone.textContent = Array.from(node.sheet.cssRules, (rule) => rule.cssText).join('\n');
    }
    clone.setAttribute('data-caweb-copied-style', 'true');
    targetDoc.head.appendChild(clone);
  });
}

function preparePopoutDocument(popup, titleText) {
  const doc = popup.document;
  doc.title = `${titleText} — Storybook`;
  doc.documentElement.style.height = '100%';
  doc.body.style.height = '100%';
  doc.body.style.margin = '0';
  doc.body.style.fontFamily =
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  doc.body.style.background = '#fff';
  syncHeadStyles(document, doc);

  let root = doc.getElementById('caweb-panel-popout-root');
  if (!root) {
    root = doc.createElement('div');
    root.id = 'caweb-panel-popout-root';
    root.style.height = '100%';
    root.style.width = '100%';
    doc.body.innerHTML = '';
    doc.body.appendChild(root);
  }
  return root;
}

function PaneHost({ entry, active }) {
  if (typeof entry?.render !== 'function') {
    return null;
  }
  return entry.render({ active });
}

function placePopoutButton(container, root) {
  const positionButton = root?.querySelector('button[aria-label^="Move addon panel to "]');
  const closeButton = root?.querySelector('button[aria-label="Close addon panel"]');
  const anchor = positionButton || closeButton;
  if (!anchor?.parentElement) {
    container.remove();
    return;
  }
  const parent = anchor.parentElement;
  const before = positionButton ? anchor.nextSibling : anchor;
  if (container.parentElement !== parent || (before !== container && container.nextSibling !== before)) {
    parent.insertBefore(container, before);
  }
}

function PanelPopoutButton() {
  const api = useStorybookApi();
  const [container, setContainer] = useState(null);

  useEffect(() => {
    const target = document.createElement('span');
    target.style.display = 'contents';
    const place = () => placePopoutButton(target, document.getElementById('storybook-panel-root'));
    // Storybook does not expose an addon-panel toolbar extension point.
    const observer = new MutationObserver(place);
    observer.observe(document.body, { childList: true, subtree: true });
    place();
    setContainer(target);
    return () => {
      observer.disconnect();
      target.remove();
    };
  }, []);

  if (!container) return null;

  return createPortal(
    <Button
      padding="small"
      variant="ghost"
      ariaLabel="Pop out selected panel"
      onClick={() => {
        const panelId = api.getSelectedPanel();
        const panel = getRegisteredPanels({ includeSplit: true }).find((item) => item.id === panelId);
        if (!panel) {
          console.error('Cannot pop out the selected Storybook panel:', panelId);
          return;
        }
        addons.getChannel().emit(OPEN_POPOUT_EVENT, { panelId, label: panel.label });
      }}
    >
      ↗
    </Button>,
    container
  );
}

function SplitContextMenu({ targetDocument = document, onOpenSplit, onDockBack }) {
  const api = useStorybookApi();
  const [menu, setMenu] = useState(null);

  useEffect(() => {
    const targetWindow = targetDocument.defaultView || window;
    const handleContextMenu = (e) => {
      const btn = e.target?.closest?.('button[role="tab"], [id^="tabbutton-"]');
      if (!btn) return;

      const allPanels = getRegisteredPanels({ includeSplit: true });
      const source = matchPanelByTabButton(btn, allPanels);
      if (!source) return;

      e.preventDefault();
      const targets =
        source.id === PANEL_ID
          ? []
          : allPanels.filter((p) => p.id !== PANEL_ID && p.id !== source.id);

      const itemCount = targets.length + 1;
      setMenu({
        x: Math.min(e.clientX, targetWindow.innerWidth - MENU_OFFSET_X),
        y: Math.min(
          e.clientY,
          targetWindow.innerHeight - (itemCount * MENU_ROW_HEIGHT + MENU_BASE_HEIGHT)
        ),
        source,
        targets,
      });
    };

    const closeMenu = () => setMenu(null);
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') closeMenu();
    };

    targetDocument.addEventListener('contextmenu', handleContextMenu);
    targetDocument.addEventListener('click', closeMenu);
    targetDocument.addEventListener('keydown', handleKeyDown);
    return () => {
      targetDocument.removeEventListener('contextmenu', handleContextMenu);
      targetDocument.removeEventListener('click', closeMenu);
      targetDocument.removeEventListener('keydown', handleKeyDown);
    };
  }, [targetDocument]);

  if (!menu) return null;

  return createPortal(
    <div
      role="menu"
      onClick={(e) => e.stopPropagation()}
      style={contextMenuStyle(menu.x, menu.y)}
    >
      <div style={contextMenuHeaderStyle}>{menu.source.label}</div>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          if (onDockBack) {
            onDockBack(menu.source.id);
          } else {
            addons.getChannel().emit(OPEN_POPOUT_EVENT, {
              panelId: menu.source.id,
              label: menu.source.label,
            });
          }
          setMenu(null);
        }}
        style={contextMenuItemStyle}
      >
        {onDockBack ? `↙ Dock “${menu.source.label}”` : `↗ Pop out “${menu.source.label}”`}
      </button>
      {menu.targets.length > 0 && (
        <>
          <div style={contextMenuDividerStyle} />
          <div style={contextMenuHeaderStyle}>Split with…</div>
          {menu.targets.map((target) => (
            <button
              key={target.id}
              type="button"
              role="menuitem"
              onClick={() => {
                const current = readSavedSplit();
                const next = {
                  ...current,
                  open: true,
                  leftId: menu.source.id,
                  rightId: target.id,
                };
                writeSavedSplit(next);
                addons.getChannel().emit(OPEN_SPLIT_EVENT, next);
                if (onOpenSplit) onOpenSplit(next);
                else api.setSelectedPanel(PANEL_ID);
                setMenu(null);
              }}
              style={contextMenuItemStyle}
            >
              {target.label}
            </button>
          ))}
        </>
      )}
    </div>,
    targetDocument.body
  );
}

function PopoutTabs({ panels, selectedPanel, onSelect, onDockBack }) {
  return (
    <StatelessTabsView
      selected={selectedPanel}
      onSelectionChange={onSelect}
      tools={
        <Button padding="small" variant="ghost" ariaLabel="Dock back" onClick={onDockBack}>
          ↙
        </Button>
      }
    >
      <StatelessTabList aria-label="Available addons">
        {panels.map(({ id, entry, label }) => (
          <StatelessTab key={id} name={id}>
            {typeof entry.title === 'function' ? React.createElement(entry.title) : entry.title || label}
          </StatelessTab>
        ))}
      </StatelessTabList>
      {panels.map(({ id, entry }) => (
        <StatelessTabPanel key={id} name={id} hasScrollbar={false}>
          {id === PANEL_ID ? (
            <SplitViewPanel active isPopout onRequestClose={onDockBack} />
          ) : (
            <PaneHost entry={entry} active />
          )}
        </StatelessTabPanel>
      ))}
    </StatelessTabsView>
  );
}

function PopoutManager() {
  const api = useStorybookApi();
  const popupRef = useRef(null);
  const activePopoutRef = useRef(null);
  const openedSplitInPopoutRef = useRef(false);
  const didEnsurePanelOnBootRef = useRef(false);
  const [popout, setPopout] = useState(null);
  const [selectedPanel, setSelectedPanel] = useState('');

  useEffect(() => {
    if (didEnsurePanelOnBootRef.current) return;
    didEnsurePanelOnBootRef.current = true;
    const frameId = window.requestAnimationFrame(() => {
      setDockedPanelVisible(api, true);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [api]);

  const restoreDocked = (targetPanelId, restoreSplit) => {
    setDockedPanelVisible(api, true);
    if (restoreSplit || targetPanelId === PANEL_ID) {
      const next = { ...readSavedSplit(), open: true };
      writeSavedSplit(next);
      addons.getChannel().emit(OPEN_SPLIT_EVENT, next);
    }
    if (targetPanelId) api.setSelectedPanel(targetPanelId);
  };

  useEffect(() => {
    const channel = addons.getChannel();

    const handleOpenPopout = ({ panelId, label }) => {
      if (!panelId) return;
      const width = panelId === PANEL_ID ? POPOUT_SPLIT_WIDTH : POPOUT_SINGLE_WIDTH;
      const popup = window.open(
        '',
        POPOUT_WINDOW_NAME,
        `popup=yes,width=${width},height=${POPOUT_HEIGHT},resizable=yes,scrollbars=yes`
      );
      if (!popup) return;

      const titleText = label || resolveTitleText(null, panelId);
      const container = preparePopoutDocument(popup, titleText);
      const cache = createCache({ key: 'caweb-popout', container: popup.document.head });
      const currentSplit = readSavedSplit();
      const includeSplit = currentSplit.open || panelId === PANEL_ID;
      popupRef.current = popup;
      activePopoutRef.current = panelId;
      openedSplitInPopoutRef.current = false;
      setSelectedPanel(panelId);

      if (panelId === PANEL_ID) {
        const closedDocked = { ...currentSplit, open: false };
        writeSavedSplit(closedDocked);
        channel.emit(OPEN_SPLIT_EVENT, closedDocked);
        if (currentSplit.leftId) {
          api.setSelectedPanel(currentSplit.leftId);
        }
      }
      setDockedPanelVisible(api, false);

      setPopout({ container, popup, cache, includeSplit, restoreSplit: panelId === PANEL_ID });
      popup.focus();
    };

    channel.on(OPEN_POPOUT_EVENT, handleOpenPopout);
    return () => {
      channel.off(OPEN_POPOUT_EVENT, handleOpenPopout);
    };
  }, [api]);

  useEffect(() => {
    if (!popout?.popup) return undefined;
    const { popup } = popout;

    const cleanupClosed = () => {
      if (!activePopoutRef.current) return;
      const panelId = resolvePopoutSelection(
        getPopoutPanels(api, popout.includeSplit || openedSplitInPopoutRef.current),
        activePopoutRef.current
      );
      activePopoutRef.current = null;
      popupRef.current = null;
      setPopout(null);
      restoreDocked(panelId, popout.restoreSplit || openedSplitInPopoutRef.current);
    };

    const timer = window.setInterval(() => {
      if (popup.closed) {
        cleanupClosed();
      }
    }, POPOUT_POLL_MS);

    const handleMainUnload = () => {
      if (!popup.closed) {
        popup.close();
      }
    };

    popup.addEventListener('beforeunload', cleanupClosed);
    window.addEventListener('beforeunload', handleMainUnload);
    return () => {
      window.clearInterval(timer);
      popup.removeEventListener('beforeunload', cleanupClosed);
      window.removeEventListener('beforeunload', handleMainUnload);
      popout.cache.sheet.flush();
    };
  }, [popout]);

  if (!popout?.container) return null;

  const panels = getPopoutPanels(api, popout.includeSplit || openedSplitInPopoutRef.current);
  const visiblePanel = resolvePopoutSelection(panels, selectedPanel);

  const dockBack = () => {
    const targetPanelId = resolvePopoutSelection(panels, activePopoutRef.current);
    activePopoutRef.current = null;
    if (popupRef.current && !popupRef.current.closed) {
      popupRef.current.close();
    }
    popupRef.current = null;
    setPopout(null);
    restoreDocked(targetPanelId, popout.restoreSplit || openedSplitInPopoutRef.current);
  };

  const selectPanel = (panelId) => {
    const panel = panels.find((item) => item.id === panelId);
    if (!panel) {
      console.error('Cannot select unavailable Storybook panel:', panelId);
      return;
    }
    activePopoutRef.current = panelId;
    setSelectedPanel(panelId);
    popout.popup.document.title = `${panel.label} — Storybook`;
  };

  return createPortal(
    <CacheProvider value={popout.cache}>
      <div style={panelRootStyle}>
        <SplitContextMenu
          targetDocument={popout.popup.document}
          onOpenSplit={() => {
            activePopoutRef.current = PANEL_ID;
            openedSplitInPopoutRef.current = true;
            setSelectedPanel(PANEL_ID);
            popout.popup.document.title = `${PANEL_TITLE} — Storybook`;
          }}
          onDockBack={(panelId) => {
            activePopoutRef.current = panelId;
            dockBack();
          }}
        />
        {panels.length > 0 ? (
          <PopoutTabs panels={panels} selectedPanel={visiblePanel} onSelect={selectPanel} onDockBack={dockBack} />
        ) : (
          <div style={popoutNoticeStyle}>
            No panels are available.
            <Button padding="small" variant="ghost" ariaLabel="Dock back" onClick={dockBack}>↙</Button>
          </div>
        )}
      </div>
    </CacheProvider>,
    popout.container
  );
}

function SplitViewPanel({ active, isPopout = false, onRequestClose }) {
  const api = useStorybookApi();
  const [split, setSplit] = useState(readSavedSplit);
  const panels = useMemo(() => getRegisteredPanels(), []);

  useEffect(() => {
    writeSavedSplit(split);
  }, [split]);

  useEffect(() => {
    const channel = addons.getChannel();
    const handleOpen = (payload) => {
      setSplit((prev) => ({
        ...prev,
        open: payload?.open !== undefined ? Boolean(payload.open) : true,
        leftId: payload?.leftId || prev.leftId,
        rightId: payload?.rightId || prev.rightId,
      }));
    };
    channel.on(OPEN_SPLIT_EVENT, handleOpen);
    return () => {
      channel.off(OPEN_SPLIT_EVENT, handleOpen);
    };
  }, []);

  const leftPanel = panels.find((p) => p.id === split.leftId) || panels[0] || null;
  const rightPanel =
    panels.find((p) => p.id === split.rightId && p.id !== leftPanel?.id) ||
    panels.find((p) => p.id !== leftPanel?.id) ||
    null;

  const handleClose = () => {
    if (isPopout && onRequestClose) {
      onRequestClose();
      return;
    }
    const next = { ...split, open: false };
    writeSavedSplit(next);
    setSplit(next);
    addons.getChannel().emit(OPEN_SPLIT_EVENT, next);
    if (leftPanel?.id) {
      api.setSelectedPanel(leftPanel.id);
    }
  };

  const startResize = (e) => {
    e.preventDefault();
    const container = e.currentTarget.parentElement;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const targetWin = container.ownerDocument?.defaultView || window;

    const onMove = (moveEvent) => {
      const pct = ((moveEvent.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.min(MAX_RATIO, Math.max(MIN_RATIO, Math.round(pct)));
      setSplit((prev) => ({ ...prev, ratio: clamped }));
    };
    const onUp = () => {
      targetWin.removeEventListener('mousemove', onMove);
      targetWin.removeEventListener('mouseup', onUp);
    };

    targetWin.addEventListener('mousemove', onMove);
    targetWin.addEventListener('mouseup', onUp);
  };

  return (
    <div style={panelRootStyle}>
      <div style={toolbarStyle}>
        <select
          aria-label="Left split panel"
          value={leftPanel?.id || ''}
          onChange={(e) => setSplit((prev) => ({ ...prev, leftId: e.target.value }))}
          style={toolbarSelectStyle}
        >
          {panels.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          title="Swap left and right panels"
          onClick={() =>
            setSplit((prev) => ({
              ...prev,
              leftId: prev.rightId,
              rightId: prev.leftId,
            }))
          }
          style={toolbarButtonStyle}
        >
          ⇄
        </button>
        <select
          aria-label="Right split panel"
          value={rightPanel?.id || ''}
          onChange={(e) => setSplit((prev) => ({ ...prev, rightId: e.target.value }))}
          style={toolbarSelectStyle}
        >
          {panels.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          title={isPopout ? 'Close popout window' : 'Close split view'}
          aria-label={isPopout ? 'Close popout window' : 'Close split view'}
          onClick={handleClose}
          style={{
            ...toolbarButtonStyle,
            marginLeft: 'auto',
          }}
        >
          ×
        </button>
      </div>

      <div style={panesRowStyle}>
        <div style={leftPaneStyle(split.ratio)}>
          {leftPanel && (
            <PaneHost
              key={`left-${leftPanel.id}`}
              entry={leftPanel.entry}
              active={active}
            />
          )}
        </div>

        <div
          role="separator"
          aria-orientation="vertical"
          title="Drag to resize split panes"
          onMouseDown={startResize}
          style={dividerStyle}
        />

        <div style={rightPaneStyle}>
          {rightPanel && (
            <PaneHost
              key={`right-${rightPanel.id}`}
              entry={rightPanel.entry}
              active={active}
            />
          )}
        </div>
      </div>
    </div>
  );
}

addons.register(ADDON_ID, () => {
  addons.add(`${ADDON_ID}/context-menu`, {
    type: types.TOOLEXTRA,
    render: () => (
      <>
        <SplitContextMenu />
        <PopoutManager />
        <PanelPopoutButton />
      </>
    ),
  });

  addons.add(PANEL_ID, {
    type: types.PANEL,
    title: PANEL_TITLE,
    hidden: () => !readSavedSplit().open,
    render: ({ active }) => (active ? <SplitViewPanel active={active} /> : null),
  });
});
