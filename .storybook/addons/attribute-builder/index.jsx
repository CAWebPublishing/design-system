// .storybook/addons/attribute-builder/index.jsx
import React, { useCallback, useEffect, useState } from 'react';
import { addons, types, useStorybookApi } from 'storybook/manager-api';
import builderConfig from './builder.json';
import {
  guessDirFromTitle,
  createEmptyForm,
  attributeToForm,
  formToPayload,
} from './formModel.js';
import {
  CoreControlSection,
  OptionsAndConditionSection,
  ValidationSection,
  DiviMappingSection,
  HtmlAttrsSection,
} from './sections.jsx';
import {
  formStyle,
  inputStyle,
  fieldsetStyle,
  legendStyle,
} from './styles.js';

const ADDON_ID = 'caweb/attribute-builder';
const PANEL_ID = `${ADDON_ID}/panel`;
export const ATTRIBUTES_UPDATED_EVENT = 'caweb/attributes/updated';

function emitAttributesUpdated(dir, attributes) {
  addons.getChannel().emit(ATTRIBUTES_UPDATED_EVENT, {
    componentDir: dir.trim(),
    attributes: attributes || {},
  });
}

function AttributeBuilderPanel() {
  const api = useStorybookApi();
  const story = api.getCurrentStoryData();
  const storyTitle = story?.title || '';
  const defaultCategory =
    storyTitle.split('/').pop()?.trim() ||
    builderConfig.panel?.defaultCategory ||
    'General';
  const docsUrl = builderConfig.panel?.docsUrl?.trim() || '';
  const docsLabel = builderConfig.panel?.docsLabel?.trim() || 'More info';

  const [componentDir, setComponentDir] = useState(() => guessDirFromTitle(storyTitle));
  const [existingAttrs, setExistingAttrs] = useState({});
  const [existingDefaults, setExistingDefaults] = useState({});
  const [selectedKey, setSelectedKey] = useState('');
  const [form, setForm] = useState(() => createEmptyForm(defaultCategory));
  const [status, setStatus] = useState('');

  const update = useCallback((field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  }, []);

  const loadDirectory = useCallback(async (dir) => {
    const cleanDir = dir.trim();
    if (!cleanDir) {
      setStatus('Enter a directory under src/components or src/semantics.');
      return;
    }

    setStatus(`Loading ${cleanDir}...`);
    try {
      const res = await fetch(
        `/__caweb/attributes?componentDir=${encodeURIComponent(cleanDir)}`,
        { cache: 'no-store' }
      );
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setStatus(
          'Dev endpoint /__caweb/attributes did not return JSON. Restart Storybook so .storybook/middleware.js loads.'
        );
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        setStatus(`Error loading: ${data.error}`);
        return;
      }

      const loadedAttrs = data.attributes || {};
      const count = Object.keys(loadedAttrs).filter((k) => k !== 'attrs').length;
      setExistingAttrs(loadedAttrs);
      setExistingDefaults(data.defaults || {});
      setStatus(
        `Loaded ${count} attribute(s) from ${cleanDir}. Pick one in the dropdown to edit.`
      );
    } catch (err) {
      setStatus(`Error loading: ${err.message}`);
    }
  }, []);

  useEffect(() => {
    if (!storyTitle) return;
    const guessed = guessDirFromTitle(storyTitle);
    const nextCategory =
      storyTitle.split('/').pop()?.trim() ||
      builderConfig.panel?.defaultCategory ||
      'General';
    setComponentDir(guessed);
    setSelectedKey('');
    setForm((prev) => ({ ...prev, category: nextCategory }));
    loadDirectory(guessed);
  }, [storyTitle, loadDirectory]);

  function resetForm() {
    setSelectedKey('');
    setForm(createEmptyForm(defaultCategory));
  }

  function handleSelectAttribute(attrKey) {
    if (!attrKey || !existingAttrs[attrKey]) {
      resetForm();
      return;
    }
    setSelectedKey(attrKey);
    setForm(attributeToForm(attrKey, existingAttrs[attrKey], existingDefaults[attrKey]));
    setStatus(`Editing "${attrKey}".`);
  }

  async function handleMoveSelected(offset) {
    const keys = Object.keys(existingAttrs).filter((k) => k !== 'attrs');
    const fromIndex = keys.indexOf(selectedKey);
    const toIndex = fromIndex + offset;
    if (fromIndex === -1 || toIndex < 0 || toIndex >= keys.length) {
      return;
    }

    const nextOrder = [...keys];
    const [moved] = nextOrder.splice(fromIndex, 1);
    nextOrder.splice(toIndex, 0, moved);

    setStatus(`Moving "${selectedKey}"...`);
    try {
      const res = await fetch('/__caweb/attributes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          componentDir: componentDir.trim(),
          order: nextOrder,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(`Error: ${data.error}`);
        return;
      }
      const nextAttrs = data.attributes || {};
      setExistingAttrs(nextAttrs);
      setExistingDefaults(data.defaults || {});
      emitAttributesUpdated(componentDir, nextAttrs);
      setStatus(`Moved "${selectedKey}" to position ${toIndex + 1} of ${nextOrder.length}.`);
    } catch (err) {
      setStatus(`Error: ${err.message}`);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus('Saving...');

    try {
      const payload = formToPayload(form);
      const res = await fetch('/__caweb/attributes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          componentDir: componentDir.trim(),
          previousKey: selectedKey || undefined,
          ...payload,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setStatus(`Error: ${data.error}`);
        return;
      }
      const nextAttrs = data.attributes || {};
      setExistingAttrs(nextAttrs);
      setExistingDefaults(data.defaults || {});
      setSelectedKey(data.key);
      emitAttributesUpdated(componentDir, nextAttrs);
      setStatus(`Saved "${data.key}" to ${componentDir}`);
    } catch (err) {
      setStatus(`Error: ${err.message}`);
    }
  }

  async function handleDelete() {
    if (!selectedKey) return;
    setStatus(`Removing "${selectedKey}"...`);
    const res = await fetch('/__caweb/attributes', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ componentDir: componentDir.trim(), key: selectedKey }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatus(`Error: ${data.error}`);
      return;
    }
    const nextAttrs = data.attributes || {};
    setExistingAttrs(nextAttrs);
    setExistingDefaults(data.defaults || {});
    emitAttributesUpdated(componentDir, nextAttrs);
    resetForm();
    setStatus(`Removed "${selectedKey}" from ${componentDir}`);
  }

  async function handleGenerateSchema() {
    setStatus('Running generate-attributes-schema.js...');
    const res = await fetch('/__caweb/schema', { method: 'POST' });
    const data = await res.json();
    setStatus(
      res.ok ? `Schema updated. ${data.output || ''}`.trim() : `Schema error: ${data.error}`
    );
  }

  const attrKeys = Object.keys(existingAttrs).filter((k) => k !== 'attrs');
  const selectedIndex = attrKeys.indexOf(selectedKey);

  return (
    <form onSubmit={handleSubmit} style={formStyle}>
      <fieldset style={{ ...fieldsetStyle, gridColumn: '1 / -1' }}>
        <legend style={legendStyle}>Target &amp; Existing Attribute</legend>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', width: '100%' }}>
          <input
            style={{ ...inputStyle, width: 'auto', flex: '1 1 220px', minWidth: 0 }}
            value={componentDir}
            onChange={(e) => setComponentDir(e.target.value)}
            placeholder={builderConfig.panel?.defaultDir || 'src/components/example'}
            required
          />
          <button type="button" onClick={() => loadDirectory(componentDir)}>
            Load
          </button>
          <select
            style={{ ...inputStyle, width: 'auto', flex: '1 1 180px', minWidth: 0 }}
            value={selectedKey}
            onChange={(e) => handleSelectAttribute(e.target.value)}
          >
            <option value="">+ New attribute ({attrKeys.length} loaded)</option>
            {attrKeys.map((k) => (
              <option key={k} value={k}>
                Edit: {k}
              </option>
            ))}
          </select>
          {selectedKey && (
            <>
              <button
                type="button"
                title="Move attribute earlier"
                disabled={selectedIndex <= 0}
                onClick={() => handleMoveSelected(-1)}
              >
                ↑
              </button>
              <button
                type="button"
                title="Move attribute later"
                disabled={selectedIndex === -1 || selectedIndex >= attrKeys.length - 1}
                onClick={() => handleMoveSelected(1)}
              >
                ↓
              </button>
              <button type="button" onClick={handleDelete}>
                Delete
              </button>
            </>
          )}
        </div>
      </fieldset>

      <CoreControlSection form={form} update={update} />
      <OptionsAndConditionSection form={form} update={update} attrKeys={attrKeys} />
      <ValidationSection form={form} update={update} />
      <DiviMappingSection form={form} update={update} />
      <HtmlAttrsSection form={form} update={update} />

      <div
        style={{
          gridColumn: '1 / -1',
          display: 'flex',
          gap: 8,
          alignItems: 'center',
          flexWrap: 'wrap',
          width: '100%',
        }}
      >
        <button type="submit">
          {selectedKey ? `Update "${selectedKey}"` : 'Add Attribute'}
        </button>
        <button type="button" onClick={resetForm}>
          Clear
        </button>
        <button type="button" onClick={handleGenerateSchema}>
          Regenerate Schema
        </button>
        {docsUrl && (
          <a
            href={docsUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontSize: 12, marginLeft: 'auto' }}
          >
            {docsLabel}
          </a>
        )}
        {status && <small style={{ width: '100%' }}>{status}</small>}
      </div>
    </form>
  );
}

addons.register(ADDON_ID, () => {
  addons.add(PANEL_ID, {
    type: types.PANEL,
    title: builderConfig.panel?.title || 'Attribute Builder',
    render: ({ active }) => (active ? <AttributeBuilderPanel /> : null),
  });
});
