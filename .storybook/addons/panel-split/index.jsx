// .storybook/addons/panel-split/index.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { addons, types, useStorybookApi } from 'storybook/manager-api';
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
  popoutBodyStyle,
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

function SplitContextMenu() {
  const api = useStorybookApi();
  const [menu, setMenu] = useState(null);

  useEffect(() => {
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
        x: Math.min(e.clientX, window.innerWidth - MENU_OFFSET_X),
        y: Math.min(
          e.clientY,
          window.innerHeight - (itemCount * MENU_ROW_HEIGHT + MENU_BASE_HEIGHT)
        ),
        source,
        targets,
      });
    };

    const closeMenu = () => setMenu(null);
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') closeMenu();
    };

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('click', closeMenu);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('click', closeMenu);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (!menu) return null;

  return (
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
          addons.getChannel().emit(OPEN_POPOUT_EVENT, {
            panelId: menu.source.id,
            label: menu.source.label,
          });
          setMenu(null);
        }}
        style={contextMenuItemStyle}
      >
        ↗ Pop out “{menu.source.label}”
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
                api.setSelectedPanel(PANEL_ID);
                setMenu(null);
              }}
              style={contextMenuItemStyle}
            >
              {target.label}
            </button>
          ))}
        </>
      )}
    </div>
  );
}

function PopoutManager() {
  const api = useStorybookApi();
  const popupRef = useRef(null);
  const activePopoutRef = useRef(null);
  const didEnsurePanelOnBootRef = useRef(false);
  const [popout, setPopout] = useState(null);

  useEffect(() => {
    if (didEnsurePanelOnBootRef.current) return;
    didEnsurePanelOnBootRef.current = true;
    const frameId = window.requestAnimationFrame(() => {
      setDockedPanelVisible(api, true);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [api]);

  const restoreDocked = (targetPanelId) => {
    setDockedPanelVisible(api, true);
    if (targetPanelId === PANEL_ID) {
      const next = { ...readSavedSplit(), open: true };
      writeSavedSplit(next);
      addons.getChannel().emit(OPEN_SPLIT_EVENT, next);
      api.setSelectedPanel(PANEL_ID);
    } else if (targetPanelId) {
      api.setSelectedPanel(targetPanelId);
    }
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
      popupRef.current = popup;
      activePopoutRef.current = panelId;

      if (panelId === PANEL_ID) {
        const current = readSavedSplit();
        const closedDocked = { ...current, open: false };
        writeSavedSplit(closedDocked);
        channel.emit(OPEN_SPLIT_EVENT, closedDocked);
        if (current.leftId) {
          api.setSelectedPanel(current.leftId);
        }
      }
      setDockedPanelVisible(api, false);

      setPopout({ panelId, label: titleText, container, popup });
      popup.focus();
    };

    channel.on(OPEN_POPOUT_EVENT, handleOpenPopout);
    return () => {
      channel.off(OPEN_POPOUT_EVENT, handleOpenPopout);
    };
  }, [api]);

  useEffect(() => {
    if (!popout?.popup) return undefined;
    const { popup, panelId } = popout;

    const cleanupClosed = () => {
      if (!activePopoutRef.current) return;
      activePopoutRef.current = null;
      popupRef.current = null;
      setPopout(null);
      restoreDocked(panelId);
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
    };
  }, [popout]);

  if (!popout?.container) return null;

  const panels = getRegisteredPanels();
  const singleEntry =
    popout.panelId === PANEL_ID
      ? null
      : panels.find((p) => p.id === popout.panelId)?.entry || null;

  const dockBack = () => {
    const targetPanelId = popout.panelId;
    activePopoutRef.current = null;
    if (popupRef.current && !popupRef.current.closed) {
      popupRef.current.close();
    }
    popupRef.current = null;
    setPopout(null);
    restoreDocked(targetPanelId);
  };

  return createPortal(
    <div style={panelRootStyle}>
      <div style={toolbarStyle}>
        <strong>{popout.label}</strong>
        <button
          type="button"
          onClick={dockBack}
          style={{ ...toolbarButtonStyle, marginLeft: 'auto' }}
        >
          ↙ Dock back
        </button>
      </div>
      <div style={popoutBodyStyle}>
        {popout.panelId === PANEL_ID ? (
          <SplitViewPanel active isPopout onRequestClose={dockBack} />
        ) : singleEntry ? (
          <PaneHost key={`popout-${popout.panelId}`} entry={singleEntry} active />
        ) : (
          <div style={popoutNoticeStyle}>Panel “{popout.panelId}” is not registered.</div>
        )}
      </div>
    </div>,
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
        {!isPopout && (
          <button
            type="button"
            title="Pop out split view in separate window"
            onClick={() =>
              addons.getChannel().emit(OPEN_POPOUT_EVENT, {
                panelId: PANEL_ID,
                label: PANEL_TITLE,
              })
            }
            style={{ ...toolbarButtonStyle, marginLeft: 'auto' }}
          >
            ↗ Pop out
          </button>
        )}
        <button
          type="button"
          title={isPopout ? 'Close popout window' : 'Close split view'}
          aria-label={isPopout ? 'Close popout window' : 'Close split view'}
          onClick={handleClose}
          style={{
            ...toolbarButtonStyle,
            marginLeft: isPopout ? 'auto' : 0,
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
