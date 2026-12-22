// .storybook/addons/panel-split/index.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { addons, types, useStorybookApi } from 'storybook/manager-api';

const ADDON_ID = 'caweb/panel-split';
const PANEL_ID = `${ADDON_ID}/panel`;
const OPEN_SPLIT_EVENT = `${ADDON_ID}/open`;
const STORAGE_KEY = 'caweb:panel-split:state';

const KNOWN_LABELS = {
  'caweb/attribute-builder/panel': 'Attribute Builder',
  'caweb/element-builder/panel': 'Element Builder',
  'storybook/controls/panel': 'Controls',
  'storybook/actions/panel': 'Actions',
  'storybook/interactions/panel': 'Interactions',
};

const DEFAULT_SPLIT = {
  open: false,
  leftId: 'caweb/attribute-builder/panel',
  rightId: 'caweb/element-builder/panel',
  ratio: 50,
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

function getRegisteredPanels() {
  const map = addons.getElements(types.PANEL) || {};
  return Object.entries(map)
    .filter(([id]) => id !== PANEL_ID)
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

      const panels = getRegisteredPanels();
      const source = matchPanelByTabButton(btn, panels);
      if (!source) return;

      e.preventDefault();
      const targets = panels.filter((p) => p.id !== source.id);
      if (targets.length === 0) return;

      setMenu({
        x: Math.min(e.clientX, window.innerWidth - 230),
        y: Math.min(e.clientY, window.innerHeight - (targets.length * 30 + 48)),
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
      style={{
        position: 'fixed',
        top: Math.max(8, menu.y),
        left: Math.max(8, menu.x),
        zIndex: 99999,
        minWidth: 215,
        padding: 4,
        background: '#fff',
        border: '1px solid #c9d1d9',
        borderRadius: 6,
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14)',
        fontSize: 12,
      }}
    >
      <div
        style={{
          padding: '4px 8px',
          fontSize: 11,
          fontWeight: 700,
          color: '#57606a',
          borderBottom: '1px solid #eaeef2',
          marginBottom: 4,
        }}
      >
        Split “{menu.source.label}” with…
      </div>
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
          style={{
            display: 'block',
            width: '100%',
            textAlign: 'left',
            padding: '6px 8px',
            border: 'none',
            background: 'transparent',
            borderRadius: 4,
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          {target.label}
        </button>
      ))}
    </div>
  );
}

function SplitViewPanel({ active }) {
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

    const onMove = (moveEvent) => {
      const pct = ((moveEvent.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.min(80, Math.max(20, Math.round(pct)));
      setSplit((prev) => ({ ...prev, ratio: clamped }));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        minWidth: 0,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 10px',
          borderBottom: '1px solid #d9dee3',
          background: '#f6f8fa',
          fontSize: 12,
          flexShrink: 0,
        }}
      >
        <select
          aria-label="Left split panel"
          value={leftPanel?.id || ''}
          onChange={(e) => setSplit((prev) => ({ ...prev, leftId: e.target.value }))}
          style={{ padding: '2px 6px', fontSize: 12 }}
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
          style={{ padding: '2px 6px', fontSize: 12, cursor: 'pointer' }}
        >
          ⇄
        </button>
        <select
          aria-label="Right split panel"
          value={rightPanel?.id || ''}
          onChange={(e) => setSplit((prev) => ({ ...prev, rightId: e.target.value }))}
          style={{ padding: '2px 6px', fontSize: 12 }}
        >
          {panels.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          title="Close split view"
          aria-label="Close split view"
          onClick={handleClose}
          style={{
            marginLeft: 'auto',
            padding: '2px 7px',
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          ×
        </button>
      </div>

      <div
        style={{
          display: 'flex',
          flex: '1 1 auto',
          minHeight: 0,
          minWidth: 0,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${split.ratio}%`,
            minWidth: 0,
            height: '100%',
            overflow: 'auto',
          }}
        >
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
          style={{
            width: 5,
            flexShrink: 0,
            cursor: 'col-resize',
            background: '#e1e6eb',
          }}
        />

        <div
          style={{
            flex: '1 1 0%',
            minWidth: 0,
            height: '100%',
            overflow: 'auto',
          }}
        >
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
    render: () => <SplitContextMenu />,
  });

  addons.add(PANEL_ID, {
    type: types.PANEL,
    title: 'Split View',
    hidden: () => !readSavedSplit().open,
    render: ({ active }) => (active ? <SplitViewPanel active={active} /> : null),
  });
});
