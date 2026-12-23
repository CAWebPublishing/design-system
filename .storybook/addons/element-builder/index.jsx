// .storybook/addons/element-builder/index.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addons, types, useArgs, useStorybookApi } from 'storybook/manager-api';
import { STORY_ARGS_UPDATED, STORY_PREPARED } from 'storybook/internal/core-events';
import { guessDirFromTitle } from '../attribute-builder/formModel.js';
import builderConfig from './builder.json';
import { ClassnamesEditor } from '../shared/ClassnamesEditor.jsx';
import { RuleValueInput } from '../shared/RuleValueInput.jsx';
import {
  validateClassnames, validateElementClassnames, validateVisibilityRule,
  validateBindings, validateHtmlAttrName, sanitizeNodesForSave, previewableElements,
  getMetadataBindingKey,
} from './enforcement.js';
import {
  ATTRIBUTES_UPDATED_EVENT,
  LIVE_PREVIEW_EVENT,
  LIVE_PREVIEW_CLEAR_EVENT,
  LIVE_PREVIEW_READY_EVENT,
} from '../shared/events.js';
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
  restoreNode,
  moveSibling,
  resolveTagName,
  getClassRuleOperator,
  setClassRuleOperator,
  resolvePreviewText,
  previewHtml,
  previewJsx,
} from './treeModel.js';

const ADDON_ID = 'caweb/element-builder';
const PANEL_ID = `${ADDON_ID}/panel`;
const WIDE_BREAKPOINT = builderConfig.layout?.wideBreakpoint ?? 820;
const TREE_PANE_WIDTH = builderConfig.layout?.treeWidth ?? 240;
const SELECTED_PANE_WIDTH = builderConfig.layout?.selectedWidth ?? 280;
const COMMON_HTML_ATTRS = builderConfig.commonHtmlAttrs || [];
const ATTRS_CLASSNAMES_DOCS = builderConfig.attrsClassnames || {};
const livePreviewOwners = new Map();
const deletedElementsByDir = new Map();

function observeStoryArgs(channel, api, storyId, onArgs) {
  const handleUpdate = (event) => {
    if (event.storyId === storyId) onArgs(event.args);
  };
  const handlePrepared = (event) => {
    if (event.id === storyId) onArgs(event.args);
  };
  channel.on(STORY_ARGS_UPDATED, handleUpdate);
  channel.on(STORY_PREPARED, handlePrepared);

  // Subscribe before reading the current story so preparation and updates are not missed.
  const story = api.getCurrentStoryData();
  if (story?.id === storyId && story.type === 'story') onArgs(story.args || {});

  return () => {
    channel.off(STORY_ARGS_UPDATED, handleUpdate);
    channel.off(STORY_PREPARED, handlePrepared);
  };
}

function clearLivePreview(channel, storyId, owner) {
  if (livePreviewOwners.get(storyId) === owner.id) {
    livePreviewOwners.delete(storyId);
  }
  if (owner.storyId !== storyId) return;
  channel.emit(LIVE_PREVIEW_CLEAR_EVENT, { storyId, ownerId: owner.id });
  owner.storyId = null;
}

function observeLivePreview(channel, storyId, owner, preview) {
  const sendPreview = () => {
    const enabled = preview.active && preview.livePreview && preview.isDirty && preview.elements.length > 0;
    if (enabled && livePreviewOwners.get(storyId) === owner.id) {
      owner.storyId = storyId;
      channel.emit(LIVE_PREVIEW_EVENT, {
        storyId,
        ownerId: owner.id,
        elements: preview.elements,
        attributes: preview.attributes,
        args: preview.args,
      });
    } else if (!enabled) {
      clearLivePreview(channel, storyId, owner);
    }
  };
  const handleReady = (payload) => {
    if (payload?.storyId === storyId) sendPreview();
  };
  channel.on(LIVE_PREVIEW_READY_EVENT, handleReady);
  sendPreview();
  return () => channel.off(LIVE_PREVIEW_READY_EVENT, handleReady);
}

function normalizeLoadedNodes(nodes = []) {
  return nodes.map((node) => ({
    ...node,
    id: node.id || makeNodeId(),
    tagBind: typeof node.tagBind === 'string' ? node.tagBind : '',
    metadataBind: typeof node.metadataBind === 'string' ? node.metadataBind : '',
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

function selectionStorageKey(dir) {
  return `caweb:element-builder:selected:${dir.trim()}`;
}

function ElementBuilderPanel({ active }) {
  const api = useStorybookApi();
  const [managerArgs, updateStoryArgs] = useArgs();
  const story = api.getCurrentStoryData();
  const storyId = story?.id || '';
  const storyTitle = story?.title || '';
  const [observedArgs, setObservedArgs] = useState(null);
  const storyArgs = observedArgs?.storyId === storyId ? observedArgs.args : managerArgs || {};

  const formRef = useRef(null);
  const previewOwnerRef = useRef(null);
  if (!previewOwnerRef.current) {
    previewOwnerRef.current = { id: makeNodeId(), storyId: null };
  }
  const [isWide, setIsWide] = useState(true);
  const [componentDir, setComponentDir] = useState(() => guessDirFromTitle(storyTitle));
  const [loadedDir, setLoadedDir] = useState('');
  const [elements, setElements] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [styleDraft, setStyleDraft] = useState('{}');
  const [attributesMap, setAttributesMap] = useState({});
  const [previewMode, setPreviewMode] = useState('html');
  const [livePreview, setLivePreview] = useState(true);
  const [isDirty, setIsDirty] = useState(false);
  const [status, setStatus] = useState('');
  const [deletions, setDeletions] = useState([]);
  const attrKeys = Object.keys(attributesMap).filter((k) => k !== 'attrs');
  const previewElements = useMemo(
    () => previewableElements(elements, attributesMap, storyArgs),
    [elements, attributesMap, storyArgs]
  );

  useEffect(() => {
    if (!storyId) return undefined;
    return observeStoryArgs(addons.getChannel(), api, storyId, (args) => {
      setObservedArgs({ storyId, args });
    });
  }, [api, storyId]);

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
      setStyleDraft(JSON.stringify(initialNode?.attrs?.style || {}, null, 2));
      setIsDirty(false);
      setLoadedDir(cleanDir);
      const history = (deletedElementsByDir.get(cleanDir) || [])
        .filter((entry) => entry.persisted && !findNode(loaded, entry.node.id));
      deletedElementsByDir.set(cleanDir, history);
      setDeletions(history);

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
    return observeLivePreview(addons.getChannel(), storyId, previewOwnerRef.current, {
      active,
      livePreview,
      isDirty,
      elements: previewElements,
      attributes: attributesMap,
      args: storyArgs || {},
    });
  }, [active, livePreview, isDirty, storyId, previewElements, attributesMap, storyArgs]);

  useEffect(() => {
    return () => {
      if (storyId) {
        clearLivePreview(addons.getChannel(), storyId, previewOwnerRef.current);
      }
    };
  }, [storyId]);

  const selectedNode = findNode(elements, selectedId);
  const slug = componentDir.trim().split('/').filter(Boolean).pop() || 'component';

  const tagBindKey = selectedNode?.tagBind?.trim() || '';
  const boundTagArgValue = tagBindKey && storyArgs ? storyArgs[tagBindKey] : undefined;
  const resolvedSelectedTag = selectedNode
    ? resolveTagName(selectedNode.tag, boundTagArgValue)
    : '';

  const boundKey = selectedNode?.bind?.trim() || '';
  const boundArgValue = boundKey && storyArgs ? storyArgs[boundKey] : undefined;
  const resolvedBoundText = selectedNode ? resolvePreviewText(selectedNode, storyArgs || {}) : '';

  const htmlAttrEntries = Object.entries(selectedNode?.htmlAttrs || {});
  const htmlAttrSuggestions = [...new Set([
    ...COMMON_HTML_ATTRS,
    ...(builderConfig.tagHtmlAttrs?.[resolvedSelectedTag] || []),
  ])];
  const htmlAttrsListId = `caweb-element-html-attrs-${previewOwnerRef.current.id}`;
  const classEntries = selectedNode?.attrs?.classnames || [];
  const metadataKey = getMetadataBindingKey(selectedNode);
  const inheritedAttrs = attributesMap[metadataKey]?.attrs;
  const inheritedClasses = Array.isArray(inheritedAttrs?.classnames)
    ? inheritedAttrs.classnames
    : typeof inheritedAttrs?.classnames === 'string' && inheritedAttrs.classnames.trim()
      ? [inheritedAttrs.classnames] : [];
  const inheritedId = typeof inheritedAttrs?.id === 'string' ? inheritedAttrs.id : '';
  const inheritedStyle = inheritedAttrs?.style || {};
  const unbindMetadataHint = selectedNode?.metadataBind?.trim()
    ? 'Clear the metadata binding' : 'Unbind the content attribute';
  const visibility = selectedNode?.visibility;
  const visibilityError = validateVisibilityRule(visibility, attrKeys);
  const bindingError = selectedNode ? validateBindings(selectedNode, attributesMap, storyArgs) : null;

  function selectNode(node) {
    setSelectedId(node.id);
    setStyleDraft(JSON.stringify(node.attrs?.style || {}, null, 2));
    if (componentDir.trim() && node.id) {
      window.sessionStorage.setItem(selectionStorageKey(componentDir), node.id);
    }
  }

  function updateElements(updater) {
    if (storyId && active && livePreview) {
      livePreviewOwners.set(storyId, previewOwnerRef.current.id);
    }
    setIsDirty(true);
    setElements(updater);
  }

  function handleUndoDelete() {
    const deleted = [...deletions].reverse().find((entry) => !findNode(elements, entry.node.id));
    if (!deleted) return;
    try {
      const restored = restoreNode(elements, deleted);
      updateElements(() => restored);
      setStatus('Restored the deleted element. Save to persist the restoration.');
    } catch (error) {
      setStatus(`Undo error: ${error.message}`);
    }
  }

  function mutateSelected(patchFn) {
    if (!selectedId) return;
    updateElements((prev) => updateNode(prev, selectedId, patchFn));
  }

  async function handleSave(e) {
    e.preventDefault();
    const { nodes: cleanedElements, errors } = sanitizeNodesForSave(elements, attributesMap, storyArgs);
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
      const dir = componentDir.trim();
      const history = (deletedElementsByDir.get(dir) || [])
        .filter((entry) => !findNode(cleanedElements, entry.node.id))
        .map((entry) => ({ ...entry, persisted: true }));
      deletedElementsByDir.set(dir, history);
      setDeletions(history);
      setStatus(`Saved elements.json, ${slug}.html, and ${slug}.jsx (story refreshes via HMR).`);
    } catch (err) {
      setStatus(`Error: ${err.message}`);
    }
  }

  const flatRows = flattenTree(elements);
  const selectedRow = flatRows.find((r) => r.node.id === selectedId);
  const canUndoDelete = componentDir.trim() === loadedDir &&
    deletions.some((entry) => !findNode(elements, entry.node.id));

  return (
    <form ref={formRef} onSubmit={handleSave} style={formStyle}>
      <div style={fullRowStyle}>
        <button type="submit">Save Elements, HTML &amp; JSX</button>
        <button type="button" onClick={handleUndoDelete} disabled={!canUndoDelete}>Undo Delete</button>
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
              onChange={(e) => {
                if (e.target.checked && isDirty && storyId && active) {
                  livePreviewOwners.set(storyId, previewOwnerRef.current.id);
                }
                setLivePreview(e.target.checked);
              }}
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
                node.attrs?.classnames?.length
                  ? `.${node.attrs.classnames
                    .filter((item) => typeof item === 'string')
                    .join('.')}`
                  : '',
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
                disabled={flatRows.length <= 1 || componentDir.trim() !== loadedDir}
                onClick={() => {
                  const siblings = selectedRow.parentId
                    ? findNode(elements, selectedRow.parentId)?.children || []
                    : elements;
                  const deleted = {
                    node: selectedRow.node,
                    parentId: selectedRow.parentId,
                    index: selectedRow.index,
                    beforeId: siblings[selectedRow.index - 1]?.id,
                    afterId: siblings[selectedRow.index + 1]?.id,
                    persisted: false,
                  };
                  const dir = componentDir.trim();
                  const history = [...(deletedElementsByDir.get(dir) || [])
                    .filter((entry) => entry.node.id !== deleted.node.id), deleted];
                  deletedElementsByDir.set(dir, history);
                  setDeletions(history);
                  const next = removeNode(elements, selectedId);
                  const fallback = next[0] || null;
                  updateElements(() => next);
                  setSelectedId(fallback?.id || '');
                  setStyleDraft(JSON.stringify(fallback?.attrs?.style || {}, null, 2));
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
              Visibility
              <select
                style={inputStyle}
                value={visibility !== undefined ? 'conditional' : 'always'}
                onChange={(e) => {
                  if (e.target.value === 'conditional') {
                    mutateSelected((node) => ({ ...node, visibility: { attr: '', when: '' } }));
                  } else {
                    mutateSelected((node) => {
                      const { visibility: ignored, ...rest } = node;
                      return rest;
                    });
                  }
                }}
              >
                <option value="always">Always visible</option>
                <option value="conditional">Conditional</option>
              </select>
            </label>
            {visibility && typeof visibility === 'object' && !Array.isArray(visibility) && (
              <div style={extraAttrItemStyle}>
                <label style={fieldStyle}>
                  Visibility attribute
                  <select
                    style={inputStyle}
                    value={visibility.attr || ''}
                    onChange={(e) => mutateSelected((node) => ({
                      ...node,
                      visibility: { ...node.visibility, attr: e.target.value },
                    }))}
                  >
                    <option value="">Select an attribute</option>
                    {visibility.attr && !attrKeys.includes(visibility.attr) && (
                      <option value={visibility.attr}>{visibility.attr} (not in attributes)</option>
                    )}
                    {attrKeys.map((key) => <option key={key} value={key}>{key}</option>)}
                  </select>
                </label>
                <label style={fieldStyle}>
                  Visibility operator
                  <select
                    style={inputStyle}
                    value={getClassRuleOperator(visibility)}
                    onChange={(e) => {
                      const operator = e.target.value;
                      mutateSelected((node) => ({
                        ...node,
                        visibility: setClassRuleOperator(node.visibility, operator),
                      }));
                    }}
                  >
                    {!getClassRuleOperator(visibility) && <option value="" disabled>Select an operator</option>}
                    <option value="when">Equal to</option>
                    <option value="notWhen">Not equal to</option>
                    {getClassRuleOperator(visibility) === 'both' && (
                      <option value="both" disabled>Equal and not equal (existing rule)</option>
                    )}
                  </select>
                </label>
                {['when', 'notWhen'].filter((condition) => Object.hasOwn(visibility, condition)).map((condition) => (
                  <RuleValueInput
                    key={condition}
                    value={visibility[condition]}
                    label={condition === 'when' ? 'Visibility when equal to' : 'Visibility when not equal to'}
                    onChange={(value) => mutateSelected((node) => ({
                      ...node,
                      visibility: { ...node.visibility, [condition]: value },
                    }))}
                  />
                ))}
              </div>
            )}
            {visibilityError && <small style={errorTextStyle}>{visibilityError} Not applied in preview.</small>}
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
              Bind tag key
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
                <input
                  style={inputStyle}
                  value={String(boundTagArgValue ?? '')}
                  readOnly
                  placeholder={selectedNode.tag}
                />
                <small>Rendered tag: &lt;{resolvedSelectedTag}&gt;</small>
                <small>Read-only here. Change the value in Controls.</small>
              </label>
            )}
            {bindingError && <small style={errorTextStyle}>{bindingError}</small>}
            <label style={fieldStyle}>
              Metadata attribute key
              <input
                style={inputStyle}
                list="caweb-element-bind-keys"
                value={selectedNode.metadataBind || ''}
                onChange={(e) => mutateSelected((node) => ({ ...node, metadataBind: e.target.value }))}
                placeholder="image"
              />
              <small>Inherit classes, ID, and styles only. When empty, use the content binding's metadata.</small>
            </label>
            <details style={detailsStyle}>
              <summary style={detailsSummaryStyle}>
                attrs.classnames{classEntries.length + inheritedClasses.length ? ` (${classEntries.length + inheritedClasses.length})` : ''}
              </summary>
              <div style={extraAttrsListStyle}>
                {ATTRS_CLASSNAMES_DOCS.docsUrl && (
                  <a href={ATTRS_CLASSNAMES_DOCS.docsUrl} target="_blank" rel="noopener noreferrer">
                    {ATTRS_CLASSNAMES_DOCS.docsLabel?.trim() || 'Docs'}
                  </a>
                )}
                {inheritedClasses.length > 0 && (
                  <>
                    <small>Inherited from "{metadataKey}". {unbindMetadataHint} to remove these classes.</small>
                    <ClassnamesEditor
                      entries={inheritedClasses}
                      readOnly
                      defaultAttribute={metadataKey}
                      allowAttributeSelection={false}
                      staticPlaceholder="class-name"
                      validateEntry={(entry) => validateClassnames([entry])}
                    />
                  </>
                )}
                <ClassnamesEditor
                  key={selectedNode.id}
                  entries={classEntries}
                  onChange={(classnames) => mutateSelected((node) => ({
                    ...node, attrs: { ...node.attrs, classnames },
                  }))}
                  attributeKeys={attrKeys}
                  defaultAttribute={selectedNode.classBind || selectedNode.bind}
                  validateEntry={(entry) => validateElementClassnames([entry], selectedNode.classBind, selectedNode.bind, attrKeys)}
                />
                {(selectedNode.classBind || classEntries.some((entry) => entry && typeof entry === 'object' && !entry.attr)) && (
                  <label style={fieldStyle}>
                    Default class rule attribute
                    <select
                      style={inputStyle}
                      value={selectedNode.classBind || ''}
                      onChange={(e) => {
                        const value = e.target.value;
                        mutateSelected((node) => ({ ...node, classBind: value }));
                      }}
                    >
                      <option value="">Use content binding (if set)</option>
                      {selectedNode.classBind && !attrKeys.includes(selectedNode.classBind) && (
                        <option value={selectedNode.classBind}>{selectedNode.classBind} (not in attributes)</option>
                      )}
                      {attrKeys.map((key) => <option key={key} value={key}>{key}</option>)}
                    </select>
                  </label>
                )}
              </div>
            </details>
            <label style={fieldStyle}>
              attrs.id
              <input
                style={inputStyle}
                value={inheritedId || selectedNode.attrs?.id || ''}
                readOnly={Boolean(inheritedId)}
                onChange={inheritedId ? undefined : (e) =>
                  mutateSelected((n) => ({
                    ...n,
                    attrs: { ...n.attrs, id: e.target.value },
                  }))
                }
                placeholder="panel-header"
              />
              {inheritedId && <small>Inherited from "{metadataKey}". {unbindMetadataHint} to edit the ID.</small>}
            </label>
            <label style={fieldStyle}>
              Bind attribute key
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
                placeholder="Optional text or {{attrKey}}"
              />
            </label>
            {Object.keys(inheritedStyle).length > 0 && (
              <label style={fieldStyle}>
                Inherited attrs.style (`{metadataKey}`)
                <textarea
                  style={monoTextareaStyle}
                  rows={2}
                  value={JSON.stringify(inheritedStyle, null, 2)}
                  readOnly
                />
                <small>{unbindMetadataHint} to remove these styles. Local styles can override individual properties.</small>
              </label>
            )}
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
                <datalist id={htmlAttrsListId}>
                  {htmlAttrSuggestions.map((name) => (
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
                          list={htmlAttrsListId}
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
              ? previewJsx(slug, previewElements, attributesMap, storyArgs || {})
              : previewHtml(previewElements, storyArgs || {}, 0, attributesMap)}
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
