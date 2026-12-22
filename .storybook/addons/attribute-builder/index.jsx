// .storybook/addons/attribute-builder/index.jsx
import React, { useCallback, useEffect, useState } from 'react';
import { addons, types, useStorybookApi } from 'storybook/manager-api';
import builderConfig from './builder.json';
import {
  ROOT_ATTRS_KEY,
  guessDirFromTitle,
  createEmptyForm,
  rootAttrsToForm,
  formToRootAttrs,
  attributeToForm,
  formToPayload,
  extractControlType,
  resolveDiviTypeForControl,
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
export const ATTRIBUTES_LOADED_EVENT = 'caweb/attributes/loaded';

function countAttributes(attributes = {}) {
  if (!attributes || typeof attributes !== 'object' || Array.isArray(attributes)) {
    return 0;
  }
  return Object.keys(attributes).filter((k) => k !== 'attrs').length;
}

function emitAttributesUpdated(dir, attributes) {
  addons.getChannel().emit(ATTRIBUTES_UPDATED_EVENT, {
    componentDir: dir.trim(),
    attributes: attributes || {},
  });
}

function AttributeBuilderTitle() {
  const [count, setCount] = useState(null);
  const baseTitle = builderConfig.panel?.title || 'Attribute Builder';

  useEffect(() => {
    const channel = addons.getChannel();
    const handleSync = (payload) => {
      if (payload && payload.attributes) {
        setCount(countAttributes(payload.attributes));
      }
    };

    channel.on(ATTRIBUTES_LOADED_EVENT, handleSync);
    channel.on(ATTRIBUTES_UPDATED_EVENT, handleSync);
    return () => {
      channel.off(ATTRIBUTES_LOADED_EVENT, handleSync);
      channel.off(ATTRIBUTES_UPDATED_EVENT, handleSync);
    };
  }, []);

  if (count === null) {
    return baseTitle;
  }

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <span>{baseTitle}</span>
      <span
        style={{
          fontSize: 11,
          fontWeight: 700,
          lineHeight: 1,
          padding: '2px 6px',
          borderRadius: 999,
          background: 'rgba(115, 130, 140, 0.16)',
        }}
      >
        {count}
      </span>
    </span>
  );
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
  const [form, setForm] = useState(() => createEmptyForm(defaultCategory, '1'));
  const [previewTab, setPreviewTab] = useState('attributes');
  const [status, setStatus] = useState('');

  const update = useCallback((field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'control') {
        const mappedDiviType = resolveDiviTypeForControl(value);
        if (mappedDiviType !== null) {
          next.diviType = mappedDiviType;
        }
        if (extractControlType(value) === 'boolean') {
          next.defaultValueText =
            String(prev.defaultValueText).trim().toLowerCase() === 'true'
              ? 'true'
              : 'false';
        }
      }
      return next;
    });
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
      const count = countAttributes(loadedAttrs);
      const nextPriority = String(count + 1);
      setExistingAttrs(loadedAttrs);
      setExistingDefaults(data.defaults || {});
      setForm((prev) => (prev.key ? prev : { ...prev, priority: nextPriority }));
      addons.getChannel().emit(ATTRIBUTES_LOADED_EVENT, {
        componentDir: cleanDir,
        attributes: loadedAttrs,
      });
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

  function resetForm(attrsSource = existingAttrs, categoryOverride = defaultCategory) {
    setSelectedKey('');
    setForm(createEmptyForm(categoryOverride, String(countAttributes(attrsSource) + 1)));
  }

  function handleSelectAttribute(attrKey) {
    if (attrKey === ROOT_ATTRS_KEY) {
      setSelectedKey(ROOT_ATTRS_KEY);
      setForm(rootAttrsToForm(existingAttrs.attrs, defaultCategory));
      setStatus('Editing root "attrs".');
      return;
    }
    if (!attrKey || !existingAttrs[attrKey]) {
      resetForm();
      return;
    }
    setSelectedKey(attrKey);
    setForm(attributeToForm(attrKey, existingAttrs[attrKey], existingDefaults[attrKey]));
    setStatus(`Editing "${attrKey}".`);
  }

  async function handleMoveSelected(offset) {
    if (!selectedKey || selectedKey === ROOT_ATTRS_KEY) return;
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
      const savedPriority = nextAttrs[selectedKey]?.priority;
      setExistingAttrs(nextAttrs);
      setExistingDefaults(data.defaults || {});
      if (savedPriority !== undefined) {
        setForm((prev) => ({ ...prev, priority: String(savedPriority) }));
      }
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
      if (selectedKey === ROOT_ATTRS_KEY) {
        const rootAttrs = formToRootAttrs(form);
        const res = await fetch('/__caweb/attributes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            componentDir: componentDir.trim(),
            rootAttrs,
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
        setStatus(
          rootAttrs
            ? `Saved root "attrs" to ${componentDir}`
            : `Removed empty root "attrs" from ${componentDir}`
        );
        return;
      }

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
      const savedPriority = nextAttrs[data.key]?.priority;
      setExistingAttrs(nextAttrs);
      setExistingDefaults(data.defaults || {});
      setSelectedKey(data.key);
      if (savedPriority !== undefined) {
        setForm((prev) => ({ ...prev, key: data.key, priority: String(savedPriority) }));
      }
      emitAttributesUpdated(componentDir, nextAttrs);
      setStatus(`Saved "${data.key}" to ${componentDir}`);
    } catch (err) {
      setStatus(`Error: ${err.message}`);
    }
  }

  async function handleDelete() {
    if (!selectedKey) return;

    if (selectedKey === ROOT_ATTRS_KEY) {
      setStatus('Removing root "attrs"...');
      const res = await fetch('/__caweb/attributes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ componentDir: componentDir.trim(), rootAttrs: null }),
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
      resetForm(nextAttrs);
      setStatus(`Removed root "attrs" from ${componentDir}`);
      return;
    }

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
    resetForm(nextAttrs);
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

  const isEditingRootAttrs = selectedKey === ROOT_ATTRS_KEY;
  const attrKeys = Object.keys(existingAttrs).filter((k) => k !== 'attrs');
  const selectedIndex = attrKeys.indexOf(selectedKey);

  let previewText = '';
  try {
    if (isEditingRootAttrs) {
      const rootAttrs = formToRootAttrs(form);
      const previewRoot = rootAttrs ? { attrs: rootAttrs } : {};
      previewText = JSON.stringify(
        previewTab === 'defaults' ? existingDefaults : previewRoot,
        null,
        2
      );
    } else {
      const { key, definition, defaultValue } = formToPayload(form);
      const previewKey = key || 'attributeKey';
      previewText = JSON.stringify(
        previewTab === 'defaults'
          ? { [previewKey]: defaultValue }
          : { [previewKey]: definition },
        null,
        2
      );
    }
  } catch (err) {
    previewText = `// ${err.message}`;
  }

  return (
    <form onSubmit={handleSubmit} style={formStyle}>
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
          {isEditingRootAttrs
            ? 'Save Root "attrs"'
            : selectedKey
              ? `Update "${selectedKey}"`
              : 'Add Attribute'}
        </button>
        <button type="button" onClick={() => resetForm()}>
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
            <option value={ROOT_ATTRS_KEY}>Edit: root attrs (component root)</option>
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
                disabled={isEditingRootAttrs || selectedIndex <= 0}
                onClick={() => handleMoveSelected(-1)}
              >
                ↑
              </button>
              <button
                type="button"
                title="Move attribute later"
                disabled={
                  isEditingRootAttrs ||
                  selectedIndex === -1 ||
                  selectedIndex >= attrKeys.length - 1
                }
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

      {isEditingRootAttrs ? (
        <HtmlAttrsSection form={form} update={update} />
      ) : (
        <>
          <CoreControlSection form={form} update={update} />
          <OptionsAndConditionSection form={form} update={update} attrKeys={attrKeys} />
          <ValidationSection form={form} update={update} />
          <DiviMappingSection form={form} update={update} />
          <HtmlAttrsSection form={form} update={update} />
        </>
      )}

      <fieldset
        style={{
          ...fieldsetStyle,
          gridColumn: '1 / -1',
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <legend style={legendStyle}>Generated Output Preview</legend>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            onClick={() => setPreviewTab('attributes')}
            style={{ fontWeight: previewTab === 'attributes' ? 700 : 400 }}
          >
            attributes.json
          </button>
          <button
            type="button"
            onClick={() => setPreviewTab('defaults')}
            style={{ fontWeight: previewTab === 'defaults' ? 700 : 400 }}
          >
            default-attributes.json
          </button>
        </div>
        <pre
          style={{
            margin: 0,
            padding: 8,
            flex: '1 1 auto',
            minHeight: 160,
            background: '#f6f8fa',
            border: '1px solid #d9dee3',
            borderRadius: 4,
            fontSize: 11,
            overflow: 'auto',
          }}
        >
          {previewText}
        </pre>
      </fieldset>
    </form>
  );
}

addons.register(ADDON_ID, () => {
  addons.add(PANEL_ID, {
    type: types.PANEL,
    title: () => <AttributeBuilderTitle />,
    render: ({ active }) => (active ? <AttributeBuilderPanel /> : null),
  });
});
