import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addons, types, useStorybookApi } from 'storybook/manager-api';
import { guessDirFromTitle } from '../attribute-builder/formModel.js';
import { SCSS_PREVIEW_EVENT, SCSS_PREVIEW_CLEAR_EVENT, SCSS_PREVIEW_READY_EVENT } from '../shared/events.js';
import { addNestedRule, addRule, parseStyles, removeRule, updateRule } from './model.js';
import config from './builder.json';
import {
  formStyle, fieldStyle, inputStyle, legendStyle, toolbarStyle, textareaStyle, rowStyle,
  declarationActionsStyle,
  panelsRowStyle, sidePaneStyle, previewPaneStyle, previewTabsStyle, previewTabButtonStyle,
} from './styles.js';

const ADDON_ID = 'caweb/scss-builder';
const owners = new Map();
let nextOwner = 0;

async function request(url, options) {
  const response = await fetch(url, { cache: 'no-store', ...options });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status}).`);
  return body;
}

function ScssBuilderPanel() {
  const api = useStorybookApi();
  const story = api.getCurrentStoryData();
  const storyId = story?.id || '';
  const storyTitle = story?.title || '';
  const formRef = useRef(null);
  const owner = useRef(null);
  if (!owner.current) owner.current = `scss-builder-${++nextOwner}`;
  const loadSequence = useRef(0);
  const [isWide, setIsWide] = useState(true);
  const [componentDir, setComponentDir] = useState(config.panel.defaultDir);
  const [loadedDir, setLoadedDir] = useState('');
  const [source, setSource] = useState('');
  const [saved, setSaved] = useState('');
  const [revision, setRevision] = useState('');
  const [status, setStatus] = useState('');
  const [previewError, setPreviewError] = useState('');
  const [live, setLive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(-1);
  const [selector, setSelector] = useState('');
  const [declarations, setDeclarations] = useState([]);
  const [editing, setEditing] = useState(false);
  const dirty = Boolean(loadedDir) && source !== saved;
  const sectionName = loadedDir ? `caweb-${loadedDir.split('/').filter(Boolean).pop()}` : '';

  const parsed = useMemo(() => {
    try { return { rules: parseStyles(source), error: '' }; }
    catch (err) { return { rules: [], error: err.message }; }
  }, [source]);
  const selectedRule = parsed.rules[selected];

  useEffect(() => {
    const el = formRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect?.width ?? 0;
      setIsWide(width >= config.layout.wideBreakpoint);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const load = useCallback(async (dir) => {
    const sequence = ++loadSequence.current;
    setBusy(true);
    setStatus(`Loading ${dir}...`);
    try {
      const data = await request(`/__caweb/scss?componentDir=${encodeURIComponent(dir.trim())}`);
      if (sequence !== loadSequence.current) return;
      setLoadedDir(dir.trim());
      setSource(data.source);
      setSaved(data.source);
      setRevision(data.revision);
      setSelected(-1);
      setStatus(`Loaded ${dir.trim()}/styles.scss.`);
    } catch (err) {
      if (sequence === loadSequence.current) setStatus(`Load failed: ${err.message}`);
    } finally {
      if (sequence === loadSequence.current) setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!storyTitle) return undefined;
    const dir = guessDirFromTitle(storyTitle);
    setComponentDir(dir);
    setLoadedDir('');
    load(dir);
    return () => { loadSequence.current += 1; };
  }, [storyId, storyTitle, load]);

  useEffect(() => {
    const rule = parsed.rules[selected];
    if (rule && editing) {
      setSelector(rule.selector);
      setDeclarations(rule.declarations.map((declaration) => ({ ...declaration })));
    } else {
      if (!rule) {
        setSelected(-1);
        setEditing(false);
      }
      setSelector('');
      setDeclarations([]);
    }
  }, [parsed, selected, editing]);

  useEffect(() => {
    if (!storyId) return undefined;
    const channel = addons.getChannel();
    const ownerId = owner.current;
    let active = true;
    let preview = null;
    const clear = () => {
      if (owners.get(storyId) === ownerId) owners.delete(storyId);
      channel.emit(SCSS_PREVIEW_CLEAR_EVENT, { storyId, ownerId });
    };
    const onClear = (payload) => {
      if (payload?.storyId === storyId && payload.error) setPreviewError(payload.error);
    };
    const onReady = (payload) => {
      if (payload?.storyId === storyId && preview && owners.get(storyId) === ownerId) {
        channel.emit(SCSS_PREVIEW_EVENT, { storyId, ownerId, ...preview });
      }
    };
    channel.on(SCSS_PREVIEW_READY_EVENT, onReady);
    channel.on(SCSS_PREVIEW_CLEAR_EVENT, onClear);
    if (!dirty || !live || parsed.error) {
      clear();
      if (parsed.error && dirty) setPreviewError(parsed.error);
      else setPreviewError('');
      return () => {
        channel.off(SCSS_PREVIEW_READY_EVENT, onReady);
        channel.off(SCSS_PREVIEW_CLEAR_EVENT, onClear);
      };
    }
    owners.set(storyId, ownerId);
    setPreviewError('');
    const timer = setTimeout(async () => {
      try {
        const result = await request('/__caweb/scss/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ componentDir: loadedDir, source }),
        });
        if (!active || owners.get(storyId) !== ownerId) return;
        preview = { css: result.css, stylesheet: result.stylesheet };
        channel.emit(SCSS_PREVIEW_EVENT, { storyId, ownerId, ...preview });
      } catch (err) {
        if (!active) return;
        clear();
        setPreviewError(err.message);
      }
    }, config.previewDelayMs);
    return () => {
      active = false;
      clearTimeout(timer);
      channel.off(SCSS_PREVIEW_READY_EVENT, onReady);
      channel.off(SCSS_PREVIEW_CLEAR_EVENT, onClear);
    };
  }, [storyId, dirty, live, source, loadedDir, parsed.error]);

  useEffect(() => () => {
    const ownerId = owner.current;
    if (owners.get(storyId) === ownerId) owners.delete(storyId);
    addons.getChannel().emit(SCSS_PREVIEW_CLEAR_EVENT, { storyId, ownerId });
  }, [storyId]);

  const selectRule = (index) => {
    setSelected(index);
    setEditing(false);
    setSelector('');
    setDeclarations([]);
  };
  const applyRule = () => {
    try {
      const next = selected < 0
        ? addRule(source, selector, declarations, sectionName)
        : editing
          ? updateRule(source, parsed.rules[selected].offset, selector, declarations, sectionName)
          : addNestedRule(source, parsed.rules[selected].offset, selector, declarations, sectionName);
      setSource(next);
      if (selected < 0) setSelected(parseStyles(next).length - 1);
      else if (editing) setSelected(selected + parseStyles(next).length - parsed.rules.length);
      setStatus(selected >= 0 && !editing ? 'Nested rule added to the SCSS draft.' : 'Rule updated in the SCSS draft.');
    } catch (err) {
      setStatus(`Could not update rule: ${err.message}`);
    }
  };
  const save = async () => {
    const draft = source;
    const sequence = loadSequence.current;
    setBusy(true);
    try {
      const data = await request('/__caweb/scss', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ componentDir: loadedDir, source: draft, revision }),
      });
      if (sequence !== loadSequence.current) return;
      setSaved(draft);
      setRevision(data.revision);
      setStatus(`Saved ${loadedDir}/styles.scss.`);
    } catch (err) {
      if (sequence === loadSequence.current) setStatus(`Save failed: ${err.message}`);
    } finally {
      if (sequence === loadSequence.current) setBusy(false);
    }
  };

  return (
    <div ref={formRef} style={formStyle}>
      <div style={toolbarStyle}>
        <label style={{ ...fieldStyle, flex: '1 1 260px' }}>
          Component directory
          <input style={inputStyle} value={componentDir} onChange={(event) => setComponentDir(event.target.value)} />
        </label>
        <button type="button" disabled={busy} onClick={() => {
          if (!dirty || window.confirm('Discard unsaved SCSS changes?')) load(componentDir);
        }}>Load</button>
        <button type="button" disabled={busy || !dirty || Boolean(parsed.error) || componentDir.trim() !== loadedDir} onClick={save}>Save</button>
        <button type="button" disabled={busy || !dirty} onClick={() => {
          if (window.confirm('Discard unsaved SCSS changes?')) {
            setSource(saved);
            setStatus('Discarded unsaved changes.');
          }
        }}>Discard</button>
        <label><input type="checkbox" checked={live} onChange={(event) => setLive(event.target.checked)} /> Live preview</label>
        <span role="status">{status}{dirty ? ' Unsaved changes.' : ''}</span>
        {loadedDir && <small>Editing: {loadedDir}/styles.scss</small>}
      </div>
      {previewError && <div role="alert" style={{ ...toolbarStyle, color: '#b3261e' }}>Preview error: {previewError}</div>}
      <div style={panelsRowStyle(isWide)}>
        <fieldset style={sidePaneStyle(isWide, config.layout.editorWidth)} disabled={!loadedDir || busy}>
          <legend style={legendStyle}>Selectors and declarations</legend>
          {parsed.error ? <div role="alert">SCSS syntax error: {parsed.error}</div> : (
            <>
              <label style={fieldStyle}>Rule
                <select style={inputStyle} value={selected} onChange={(event) => selectRule(Number(event.target.value))}>
                  <option value={-1}>New rule</option>
                  {parsed.rules.map((rule, index) => (
                    <option value={index} key={rule.offset}>{rule.context ? `${rule.context} > ` : ''}{rule.selector}</option>
                  ))}
                </select>
              </label>
              {selectedRule && <>
                <label style={fieldStyle}>Selected rule SCSS
                  <textarea aria-label="Selected rule SCSS" readOnly spellCheck={false} wrap="off"
                    rows={6} style={textareaStyle} value={selectedRule.block} />
                </label>
                <button type="button" onClick={() => setEditing(!editing)}>
                  {editing ? 'Back to adding nested rules' : 'Edit selected rule'}
                </button>
              </>}
              <label style={fieldStyle}>{selectedRule && !editing ? 'Nested selector' : 'Selector'}
                <input style={inputStyle} value={selector} onChange={(event) => setSelector(event.target.value)} />
              </label>
              {selectedRule && !editing && <small>Relative to the selected rule, for example .title, &amp;:hover, or &gt; .icon.</small>}
              {declarations.map((declaration, index) => (
                <div style={rowStyle} key={index}>
                  <label style={fieldStyle}>Property
                    <input style={inputStyle} value={declaration.property} onChange={(event) => setDeclarations((current) =>
                      current.map((item, i) => i === index ? { ...item, property: event.target.value } : item))} />
                  </label>
                  <label style={fieldStyle}>Value
                    <input style={inputStyle} value={declaration.value} onChange={(event) => setDeclarations((current) =>
                      current.map((item, i) => i === index ? { ...item, value: event.target.value } : item))} />
                  </label>
                  <div style={declarationActionsStyle}>
                    <label><input type="checkbox" checked={Boolean(declaration.important)} onChange={(event) => setDeclarations((current) =>
                      current.map((item, i) => i === index ? { ...item, important: event.target.checked } : item))} /> !important</label>
                    <button type="button" aria-label={`Remove declaration ${index + 1}`} onClick={() =>
                      setDeclarations((current) => current.filter((_, i) => i !== index))}>×</button>
                  </div>
                </div>
              ))}
              <div style={toolbarStyle}>
                <button type="button" onClick={() => setDeclarations((current) => [...current, { property: '', value: '', important: false }])}>+ Declaration</button>
                <button type="button" disabled={!selector.trim()} onClick={applyRule}>
                  {selected < 0 ? 'Add rule' : editing ? 'Apply rule' : 'Add nested rule'}
                </button>
                {selected >= 0 && <button type="button" onClick={() => {
                  if (window.confirm('Remove this rule and its nested content?')) {
                    try {
                      setSource(removeRule(source, parsed.rules[selected].offset, sectionName));
                      setSelected(-1);
                      setStatus('Rule removed from the SCSS draft.');
                    } catch (err) {
                      setStatus(`Could not remove rule: ${err.message}`);
                    }
                  }
                }}>Remove rule</button>}
              </div>
              <small>Changes to these fields are applied to the SCSS draft with the button above.</small>
            </>
          )}
        </fieldset>
        <fieldset style={previewPaneStyle(isWide)} disabled={!loadedDir || busy}>
          <legend style={legendStyle}>Generated Output Preview</legend>
          <div style={previewTabsStyle}><span style={previewTabButtonStyle(true)}>styles.scss</span></div>
          <textarea aria-label="SCSS source" spellCheck={false} wrap="off" style={textareaStyle} value={source} onChange={(event) => setSource(event.target.value)} />
          <small>Keep imports and wrap added or edited sections in scss-docs markers.</small>
        </fieldset>
      </div>
    </div>
  );
}

addons.register(ADDON_ID, () => {
  addons.add(`${ADDON_ID}/panel`, {
    type: types.PANEL,
    title: config.panel.title,
    render: ({ active }) => (
      <div hidden={!active} style={{ height: '100%' }}><ScssBuilderPanel /></div>
    ),
  });
});
