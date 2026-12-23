// .storybook/addons/element-builder/index.jsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { addons, types, useArgs, useStorybookApi } from 'storybook/manager-api';
import { guessDirFromTitle } from '../attribute-builder/formModel.js';
import builderConfig from './builder.json';
import {
  LIVE_PREVIEW_EVENT,
  LIVE_PREVIEW_CLEAR_EVENT,
} from './livePreviewDecorator.jsx';
import {
  formStyle,
  fieldStyle,
  inputStyle,
  fieldsetStyle,
  legendStyle,
  fullRowStyle,
  targetRowStyle,
  growInputStyle,
  livePreviewLabelStyle,
  panelsRowStyle,
  sidePaneStyle,
  previewPaneStyle,
  treeListStyle,
  treeNodeButtonStyle,
  treeActionsStyle,
  monoTextareaStyle,
  detailsStyle,
  detailsSummaryStyle,
  extraAttrsListStyle,
  extraAttrItemStyle,
  extraAttrRowStyle,
  extraAttrNameInputStyle,
  extraAttrValueInputStyle,
  errorTextStyle,
  previewTabsStyle,
  previewTabButtonStyle,
  previewPreStyle,
} from './styles.js';
import {
  makeNodeId,
  createNode,
  flattenTree,
  findNode,
  updateNode,
  appendChildNode,
  removeNode,
  moveSibling,
  resolveTagName,
  validateHtmlAttrName,
  previewHtml,
  previewJsx,
} from './treeModel.js';

const ADDON_ID = 'caweb/element-builder';
const PANEL_ID = `${ADDON_ID}/panel`;
const ATTRIBUTES_UPDATED_EVENT = 'caweb/attributes/updated';

const WIDE_BREAKPOINT = builderConfig.layout?.wideBreakpoint ?? 820;
const TREE_PANE_WIDTH = builderConfig.layout?.treeWidth ?? 240;
const SELECTED_PANE_WIDTH = builderConfig.layout?.selectedWidth ?? 280;
const COMMON_HTML_ATTRS = builderConfig.commonHtmlAttrs || [];

function normalizeLoadedNodes(nodes = []) {
  return nodes.map((node) => ({
    ...node,
    id: node.id || makeNodeId(),
    tagBind: typeof node.tagBind === 'string' ? node.tagBind : '',
    attrs: {
      classnames: Array.isArray(node.attrs?.classnames)
        ? node.attrs.classnames
        : typeof node.attrs?.classnames === 'string' && node.attrs.classnames.trim()
          ? node.attrs.classnames.split(/\s+/).filter(Boolean)
          : [],
      id: typeof node.attrs?.id === 'string' ? node.attrs.id : '',
      style:
        node.attrs?.style && typeof node.attrs.style === 'object' && !Array.isArray(node.attrs.style)
          ? node.attrs.style
          : {},
    },
    htmlAttrs:
      node.htmlAttrs && typeof node.htmlAttrs === 'object' && !Array.isArray(node.htmlAttrs)
        ? node.htmlAttrs
        : {},
    text: typeof node.text === 'string' ? node.text : '',
    bind: typeof node.bind === 'string' ? node.bind : '',
    children: Array.isArray(node.children) ? normalizeLoadedNodes(node.children) : [],
  }));
}

function sanitizeNodesForSave(nodes = []) {
  const errors = [];
  const cleaned = nodes.map((node) => {
    const nextHtmlAttrs = {};
    for (const [rawKey, rawVal] of Object.entries(node.htmlAttrs || {})) {
      const key = rawKey.trim();
      if (!key) continue;
      const err = validateHtmlAttrName(key);
      if (err) {
        errors.push(`<${node.tag}>: ${err}`);
      } else {
        nextHtmlAttrs[key] = rawVal;
      }
    }
    const childResult = sanitizeNodesForSave(node.children || []);
    errors.push(...childResult.errors);
    return {
      ...node,
      htmlAttrs: nextHtmlAttrs,
      children: childResult.nodes,
    };
  });
  return { nodes: cleaned, errors };
}

function selectionStorageKey(dir) {
  return `caweb:element-builder:selected:${dir.trim()}`;
}

function getTagOptions(attrDef) {
  const raw = attrDef?.options ?? attrDef?.control?.options;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === 'string') return { value: item, label: item };
      if (item && typeof item === 'object' && item.value !== undefined) {
        return { value: String(item.value), label: String(item.label ?? item.value) };
      }
      return null;
    })
    .filter(Boolean);
}

function ElementBuilderPanel({ active }) {
  const api = useStorybookApi();
  const [storyArgs, updateStoryArgs] = useArgs();
  const story = api.getCurrentStoryData();
  const storyId = story?.id || '';
  const storyTitle = story?.title || '';

  const formRef = useRef(null);
  const [isWide, setIsWide] = useState(true);
  const [componentDir, setComponentDir] = useState(() => guessDirFromTitle(storyTitle));
  const [elements, setElements] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [classnamesDraft, setClassnamesDraft] = useState('');
  const [styleDraft, setStyleDraft] = useState('{}');
  const [attributesMap, setAttributesMap] = useState({});
  const [previewMode, setPreviewMode] = useState('html');
  const [livePreview, setLivePreview] = useState(true);
  const [isDirty, setIsDirty] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    const el = formRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect?.width ?? 0;
      setIsWide(width >= WIDE_BREAKPOINT);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const refreshAttributes = useCallback(async (dir) => {
    const cleanDir = dir.trim();
    if (!cleanDir) return;
    try {
      const attrRes = await fetch(
        `/__caweb/attributes?componentDir=${encodeURIComponent(cleanDir)}`,
        { cache: 'no-store' }
      );
      if (attrRes.ok) {
        const attrData = await attrRes.json();
        setAttributesMap(attrData.attributes || {});
      }
    } catch {
      // Keep existing attributesMap if refresh fails.
    }
  }, []);

  const loadDirectory = useCallback(async (dir) => {
    const cleanDir = dir.trim();
    if (!cleanDir) {
      setStatus('Enter a directory under src/components or src/semantics.');
      return;
    }

    setStatus(`Loading ${cleanDir}...`);
    try {
      const [elRes, attrRes] = await Promise.all([
        fetch(`/__caweb/elements?componentDir=${encodeURIComponent(cleanDir)}`, {
          cache: 'no-store',
        }),
        fetch(`/__caweb/attributes?componentDir=${encodeURIComponent(cleanDir)}`, {
          cache: 'no-store',
        }),
      ]);
      const elData = await elRes.json();
      if (!elRes.ok) {
        setStatus(`Error loading elements: ${elData.error}`);
        return;
      }

      const loaded = normalizeLoadedNodes(elData.elements || []);
      const flat = flattenTree(loaded);
      const savedSelectedId = window.sessionStorage.getItem(selectionStorageKey(cleanDir));
      const initialNode =
        (savedSelectedId && findNode(loaded, savedSelectedId)) ||
        flat.find((row) => row.node.text !== '')?.node ||
        loaded[0] ||
        null;

      setElements(loaded);
      setSelectedId(initialNode?.id || '');
      setClassnamesDraft((initialNode?.attrs?.classnames || []).join(' '));
      setStyleDraft(JSON.stringify(initialNode?.attrs?.style || {}, null, 2));
      setIsDirty(false);

      if (attrRes.ok) {
        const attrData = await attrRes.json();
        setAttributesMap(attrData.attributes || {});
      }
      setStatus(`Loaded ${flat.length} element(s) from ${cleanDir}.`);
    } catch (err) {
      setStatus(`Error loading: ${err.message}`);
    }
  }, []);

  useEffect(() => {
    if (!storyTitle) return;
    const guessed = guessDirFromTitle(storyTitle);
    setComponentDir(guessed);
    loadDirectory(guessed);
  }, [storyTitle, loadDirectory]);

  useEffect(() => {
    const channel = addons.getChannel();
    const handleAttributesUpdated = (payload) => {
      const updatedDir = payload?.componentDir?.trim();
      if (!updatedDir || updatedDir === componentDir.trim()) {
        refreshAttributes(componentDir);
      }
    };
    channel.on(ATTRIBUTES_UPDATED_EVENT, handleAttributesUpdated);
    return () => {
      channel.off(ATTRIBUTES_UPDATED_EVENT, handleAttributesUpdated);
    };
  }, [componentDir, refreshAttributes]);

  useEffect(() => {
    if (active) {
      refreshAttributes(componentDir);
    }
  }, [active, componentDir, refreshAttributes]);

  useEffect(() => {
    if (!storyId) return;
    const channel = addons.getChannel();

    if (active && livePreview && isDirty && elements.length > 0) {
      channel.emit(LIVE_PREVIEW_EVENT, {
        storyId,
        elements,
        attributes: attributesMap,
        args: storyArgs || {},
      });
    } else {
      channel.emit(LIVE_PREVIEW_CLEAR_EVENT, { storyId });
    }
  }, [active, livePreview, isDirty, storyId, elements, attributesMap, storyArgs]);

  useEffect(() => {
    return () => {
      if (storyId) {
        addons.getChannel().emit(LIVE_PREVIEW_CLEAR_EVENT, { storyId });
      }
    };
  }, [storyId]);

  const selectedNode = findNode(elements, selectedId);
  const attrKeys = Object.keys(attributesMap).filter((k) => k !== 'attrs');
  const slug = componentDir.trim().split('/').filter(Boolean).pop() || 'component';

  const tagBindKey = selectedNode?.tagBind?.trim() || '';
  const boundTagArgValue = tagBindKey && storyArgs ? storyArgs[tagBindKey] : undefined;
  const boundTagOptions = tagBindKey ? getTagOptions(attributesMap[tagBindKey]) : [];
  const resolvedSelectedTag = selectedNode
    ? resolveTagName(selectedNode.tag, boundTagArgValue)
    : '';

  const boundKey = selectedNode?.bind?.trim() || '';
  const boundArgValue = boundKey && storyArgs ? storyArgs[boundKey] : undefined;
  const resolvedBoundText =
    (typeof boundArgValue === 'string' || typeof boundArgValue === 'number'
      ? String(boundArgValue)
      : '') ||
    selectedNode?.text ||
    '';

  const htmlAttrEntries = Object.entries(selectedNode?.htmlAttrs || {});

  function selectNode(node) {
    setSelectedId(node.id);
    setClassnamesDraft((node.attrs?.classnames || []).join(' '));
    setStyleDraft(JSON.stringify(node.attrs?.style || {}, null, 2));
    if (componentDir.trim() && node.id) {
      window.sessionStorage.setItem(selectionStorageKey(componentDir), node.id);
    }
  }

  function updateElements(updater) {
    setIsDirty(true);
    setElements(updater);
  }

  function mutateSelected(patchFn) {
    if (!selectedId) return;
    updateElements((prev) => updateNode(prev, selectedId, patchFn));
  }

  async function handleSave(e) {
    e.preventDefault();
    const { nodes: cleanedElements, errors } = sanitizeNodesForSave(elements);
    if (errors.length > 0) {
      setStatus(`Validation error: ${errors[0]}`);
      return;
    }

    setStatus(`Saving elements.json, ${slug}.html, and ${slug}.jsx...`);
    try {
      const res = await fetch('/__caweb/elements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          componentDir: componentDir.trim(),
          elements: cleanedElements,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(`Error: ${data.error}`);
        return;
      }
      setElements(cleanedElements);
      setIsDirty(false);
      setStatus(`Saved elements.json, ${slug}.html, and ${slug}.jsx (story refreshes via HMR).`);
    } catch (err) {
      setStatus(`Error: ${err.message}`);
    }
  }

  const flatRows = flattenTree(elements);
  const selectedRow = flatRows.find((r) => r.node.id === selectedId);

  return (
    <form ref={formRef} onSubmit={handleSave} style={formStyle}>
      <div style={fullRowStyle}>
        <button type="submit">Save Elements, HTML &amp; JSX</button>
        {isDirty && (
          <button type="button" onClick={() => loadDirectory(componentDir)}>
            Discard Unsaved Changes
          </button>
        )}
        {status && <small>{status}</small>}
      </div>

      <fieldset style={{ ...fieldsetStyle, gridColumn: '1 / -1' }}>
        <legend style={legendStyle}>Target Component</legend>
        <div style={targetRowStyle}>
          <input
            style={growInputStyle(220)}
            value={componentDir}
            onChange={(e) => setComponentDir(e.target.value)}
            placeholder={builderConfig.panel?.defaultDir || 'src/components/panel'}
            required
          />
          <button type="button" onClick={() => loadDirectory(componentDir)}>
            Load
          </button>
          <button
            type="button"
            onClick={() => {
              const child = createNode('div');
              updateElements((prev) => appendChildNode(prev, selectedId || null, child));
              selectNode(child);
            }}
          >
            + Add Child
          </button>
          <button
            type="button"
            onClick={() => {
              const sibling = createNode('div');
              updateElements((prev) =>
                appendChildNode(prev, selectedRow?.parentId || null, sibling)
              );
              selectNode(sibling);
            }}
          >
            + Add Sibling
          </button>
          <label style={livePreviewLabelStyle}>
            <input
              type="checkbox"
              checked={livePreview}
              onChange={(e) => setLivePreview(e.target.checked)}
            />
            Live preview
          </label>
        </div>
      </fieldset>

      <div style={panelsRowStyle(isWide)}>
        <fieldset style={sidePaneStyle(isWide, TREE_PANE_WIDTH)}>
          <legend style={legendStyle}>Element Tree</legend>
          <div style={treeListStyle}>
            {flatRows.map(({ node, depth }) => {
              const activeRow = node.id === selectedId;
              const rowTagBind = node.tagBind?.trim() || '';
              const rowTag = resolveTagName(
                node.tag,
                rowTagBind && storyArgs ? storyArgs[rowTagBind] : undefined
              );
              const label = [
                rowTagBind ? `<${rowTag} ← ${rowTagBind}>` : `<${rowTag}>`,
                node.attrs?.classnames?.length ? `.${node.attrs.classnames.join('.')}` : '',
                node.attrs?.id ? `#${node.attrs.id}` : '',
              ]
                .filter(Boolean)
                .join('');

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => selectNode(node)}
                  style={treeNodeButtonStyle(depth, activeRow)}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {selectedRow && (
            <div style={treeActionsStyle}>
              <button
                type="button"
                disabled={selectedRow.index <= 0}
                onClick={() => updateElements((prev) => moveSibling(prev, selectedId, -1))}
              >
                ↑
              </button>
              <button
                type="button"
                disabled={selectedRow.index >= selectedRow.siblingCount - 1}
                onClick={() => updateElements((prev) => moveSibling(prev, selectedId, 1))}
              >
                ↓
              </button>
              <button
                type="button"
                disabled={flatRows.length <= 1}
                onClick={() => {
                  updateElements((prev) => {
                    const next = removeNode(prev, selectedId);
                    const fallback = next[0] || null;
                    setSelectedId(fallback?.id || '');
                    setClassnamesDraft((fallback?.attrs?.classnames || []).join(' '));
                    setStyleDraft(JSON.stringify(fallback?.attrs?.style || {}, null, 2));
                    return next;
                  });
                }}
              >
                Delete
              </button>
            </div>
          )}
        </fieldset>

        {selectedNode && (
          <fieldset style={sidePaneStyle(isWide, SELECTED_PANE_WIDTH)}>
            <legend style={legendStyle}>Selected Element</legend>
            <label style={fieldStyle}>
              Tag (fallback)
              <select
                style={inputStyle}
                value={selectedNode.tag}
                onChange={(e) =>
                  mutateSelected((n) => ({ ...n, tag: e.target.value }))
                }
              >
                {(builderConfig.tags || []).map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label style={fieldStyle}>
              Bind tag key (`data-tag-bind`)
              <input
                style={inputStyle}
                list="caweb-element-bind-keys"
                value={selectedNode.tagBind || ''}
                onChange={(e) =>
                  mutateSelected((n) => ({ ...n, tagBind: e.target.value }))
                }
                placeholder="titleHeadingLevel"
              />
            </label>
            {tagBindKey && (
              <label style={fieldStyle}>
                Bound tag value (`{tagBindKey}`)
                {boundTagOptions.length > 0 ? (
                  <select
                    style={inputStyle}
                    value={boundTagArgValue ?? ''}
                    onChange={(e) => updateStoryArgs({ [tagBindKey]: e.target.value })}
                  >
                    <option value="">Fallback (&lt;{selectedNode.tag}&gt;)</option>
                    {boundTagOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    style={inputStyle}
                    value={boundTagArgValue ?? ''}
                    onChange={(e) => updateStoryArgs({ [tagBindKey]: e.target.value })}
                    placeholder={selectedNode.tag}
                  />
                )}
                <small>Rendered tag: &lt;{resolvedSelectedTag}&gt;</small>
              </label>
            )}
            <label style={fieldStyle}>
              attrs.classnames (space-separated)
              <input
                style={inputStyle}
                value={classnamesDraft}
                onChange={(e) => {
                  const raw = e.target.value;
                  setClassnamesDraft(raw);
                  const classnames = raw.split(/\s+/).filter(Boolean);
                  mutateSelected((n) => ({
                    ...n,
                    attrs: { ...n.attrs, classnames },
                  }));
                }}
                placeholder="panel panel-default"
              />
            </label>
            <label style={fieldStyle}>
              attrs.id
              <input
                style={inputStyle}
                value={selectedNode.attrs?.id || ''}
                onChange={(e) =>
                  mutateSelected((n) => ({
                    ...n,
                    attrs: { ...n.attrs, id: e.target.value },
                  }))
                }
                placeholder="panel-header"
              />
            </label>
            <label style={fieldStyle}>
              Bind attribute key (`data-bind`)
              <input
                style={inputStyle}
                list="caweb-element-bind-keys"
                value={selectedNode.bind || ''}
                onChange={(e) =>
                  mutateSelected((n) => ({ ...n, bind: e.target.value }))
                }
                placeholder="heading"
              />
              <datalist id="caweb-element-bind-keys">
                {attrKeys.map((k) => (
                  <option key={k} value={k} />
                ))}
              </datalist>
            </label>
            {boundKey && (
              <label style={fieldStyle}>
                Bound Control value (`{boundKey}`)
                <input
                  style={inputStyle}
                  value={boundArgValue ?? ''}
                  onChange={(e) => updateStoryArgs({ [boundKey]: e.target.value })}
                  placeholder={selectedNode.text || `Synced with Controls.${boundKey}`}
                />
                {resolvedBoundText && (
                  <small>Rendered text: {resolvedBoundText}</small>
                )}
              </label>
            )}
            <label style={fieldStyle}>
              Inner text (fallback when unbound or empty)
              <input
                style={inputStyle}
                value={selectedNode.text ?? ''}
                onChange={(e) =>
                  mutateSelected((n) => ({ ...n, text: e.target.value }))
                }
                placeholder="Optional static text"
              />
            </label>
            <label style={fieldStyle}>
              attrs.style (JSON object)
              <textarea
                style={monoTextareaStyle}
                rows={2}
                value={styleDraft}
                onChange={(e) => {
                  const raw = e.target.value;
                  setStyleDraft(raw);
                  try {
                    const parsed = JSON.parse(raw || '{}');
                    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                      mutateSelected((n) => ({
                        ...n,
                        attrs: { ...n.attrs, style: parsed },
                      }));
                    }
                  } catch {
                    // Wait for valid JSON before updating node state.
                  }
                }}
              />
            </label>
            <details style={detailsStyle}>
              <summary style={detailsSummaryStyle}>
                Extra HTML attributes
                {htmlAttrEntries.length ? ` (${htmlAttrEntries.length})` : ''}
              </summary>
              <div style={extraAttrsListStyle}>
                <datalist id="caweb-common-html-attrs">
                  {COMMON_HTML_ATTRS.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>

                {htmlAttrEntries.map(([attrName, attrVal], idx) => {
                  const nameError = validateHtmlAttrName(attrName);
                  return (
                    <div key={idx} style={extraAttrItemStyle}>
                      <div style={extraAttrRowStyle}>
                        <input
                          style={extraAttrNameInputStyle(Boolean(nameError))}
                          list="caweb-common-html-attrs"
                          value={attrName}
                          placeholder="aria-label"
                          onChange={(e) => {
                            const nextKey = e.target.value;
                            mutateSelected((n) => {
                              const entries = Object.entries(n.htmlAttrs || {});
                              entries[idx] = [nextKey, attrVal];
                              return { ...n, htmlAttrs: Object.fromEntries(entries) };
                            });
                          }}
                        />
                        <input
                          style={extraAttrValueInputStyle}
                          value={String(attrVal ?? '')}
                          placeholder="value or {{attrKey}}"
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            mutateSelected((n) => {
                              const entries = Object.entries(n.htmlAttrs || {});
                              entries[idx] = [attrName, nextVal];
                              return { ...n, htmlAttrs: Object.fromEntries(entries) };
                            });
                          }}
                        />
                        <button
                          type="button"
                          title="Remove attribute"
                          onClick={() => {
                            mutateSelected((n) => {
                              const entries = Object.entries(n.htmlAttrs || {});
                              entries.splice(idx, 1);
                              return { ...n, htmlAttrs: Object.fromEntries(entries) };
                            });
                          }}
                        >
                          ×
                        </button>
                      </div>
                      {nameError && <small style={errorTextStyle}>{nameError}</small>}
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    mutateSelected((n) => ({
                      ...n,
                      htmlAttrs: { ...(n.htmlAttrs || {}), '': '' },
                    }));
                  }}
                >
                  + Add attribute
                </button>
              </div>
            </details>
          </fieldset>
        )}

        <fieldset style={previewPaneStyle(isWide)}>
          <legend style={legendStyle}>Generated Output Preview</legend>
          <div style={previewTabsStyle}>
            <button
              type="button"
              onClick={() => setPreviewMode('html')}
              style={previewTabButtonStyle(previewMode === 'html')}
            >
              {slug}.html
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('jsx')}
              style={previewTabButtonStyle(previewMode === 'jsx')}
            >
              {slug}.jsx
            </button>
          </div>
          <pre style={previewPreStyle}>
            {previewMode === 'jsx'
              ? previewJsx(slug, elements, attributesMap, storyArgs || {})
              : previewHtml(elements, storyArgs || {}, 0, attributesMap)}
          </pre>
        </fieldset>
      </div>
    </form>
  );
}

addons.register(ADDON_ID, () => {
  addons.add(PANEL_ID, {
    type: types.PANEL,
    title: builderConfig.panel?.title || 'Element Builder',
    render: ({ active }) => (active ? <ElementBuilderPanel active={active} /> : null),
  });
});
