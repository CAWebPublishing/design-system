// .storybook/addons/attribute-builder/sections.jsx
import React from 'react';
import builderConfig from './builder.json';
import { isBooleanDefaultField } from './formModel.js';
import { fieldStyle, inputStyle, fieldsetStyle, legendStyle } from './styles.js';

const fieldMeta = (name) => builderConfig.fields?.[name] || {};
const sectionMeta = (name) =>
  builderConfig.sections?.[name] || { enabled: true, legend: name };

const SECTION_FIELDS = {
  core: [
    'key',
    'label',
    'type',
    'priority',
    'category',
    'control',
    'attrRequired',
    'description',
    'defaultValueText',
  ],
  options: ['optionsText', 'labelsText'],
  condition: ['ifArg', 'ifOperator', 'ifValueText'],
  validation: [
    'validationType',
    'validationDomain',
    'allowRelative',
    'required',
    'itemField',
  ],
  divi: ['diviType', 'diviGroup', 'diviD4Name', 'diviD4Expand'],
  attrs: ['attrsClassnamesText', 'attrsId', 'attrsStyleText'],
};

const DEFAULT_SECTION_BY_FIELD = Object.entries(SECTION_FIELDS).reduce(
  (map, [sectionName, names]) => {
    names.forEach((name) => {
      map[name] = sectionName;
    });
    return map;
  },
  {}
);

function resolveFieldSection(name) {
  const configured = fieldMeta(name).section;
  if (typeof configured === 'string' && configured.trim() !== '') {
    return configured.trim();
  }
  return DEFAULT_SECTION_BY_FIELD[name] || 'core';
}

function getOrderedSectionFields(sectionName) {
  const jsonKeys = Object.keys(builderConfig.fields || {}).filter(
    (name) => resolveFieldSection(name) === sectionName
  );
  const remaining = (SECTION_FIELDS[sectionName] || []).filter(
    (name) => resolveFieldSection(name) === sectionName && !jsonKeys.includes(name)
  );
  const combined = [...jsonKeys, ...remaining];

  return combined
    .map((name, index) => ({
      name,
      index,
      priority: fieldMeta(name).priority ?? Number.MAX_SAFE_INTEGER,
    }))
    .sort((a, b) => a.priority - b.priority || a.index - b.index)
    .map((entry) => entry.name);
}

function renderOptions(name) {
  const options = fieldMeta(name).options || [];
  return options.map((opt) => {
    const value = typeof opt === 'string' ? opt : opt.value;
    const text = typeof opt === 'string' ? opt : opt.label ?? opt.value;
    return (
      <option key={value} value={value}>
        {text}
      </option>
    );
  });
}

function FieldHeading({ name, suffix = '' }) {
  const meta = fieldMeta(name);
  const text = `${meta.label || name}${suffix}`;
  const url = meta.docsUrl?.trim();
  const linkLabel = meta.docsLabel?.trim() || 'Docs';

  if (!url) {
    return text;
  }

  return (
    <span
      style={{
        display: 'inline-flex',
        justifyContent: 'flex-start',
        alignItems: 'baseline',
        gap: 6,
      }}
    >
      <span>{text}</span>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        style={{ fontSize: 11, fontWeight: 400 }}
      >
        {linkLabel}
      </a>
    </span>
  );
}

function renderField(name, form, update, attrKeys = []) {
  const meta = fieldMeta(name);

  if (Array.isArray(meta.options) && meta.options.length > 0) {
    const optionValues = meta.options.map((opt) =>
      typeof opt === 'string' ? opt : opt.value
    );
    const currentValue = form[name] ?? '';
    const hasCustomValue =
      currentValue !== '' && !optionValues.includes(currentValue);

    return (
      <label key={name} style={fieldStyle}>
        <FieldHeading name={name} />
        <select
          style={inputStyle}
          value={currentValue}
          onChange={(e) => update(name, e.target.value)}
        >
          {hasCustomValue && (
            <option value={currentValue}>{currentValue}</option>
          )}
          {renderOptions(name)}
        </select>
      </label>
    );
  }

  if (name === 'key' || name === 'label') {
    return (
      <label key={name} style={fieldStyle}>
        <FieldHeading name={name} />
        <input
          style={inputStyle}
          value={form[name]}
          onChange={(e) => update(name, e.target.value)}
          placeholder={meta.placeholder}
          required
        />
      </label>
    );
  }

  if (name === 'priority') {
    return (
      <label key={name} style={fieldStyle}>
        <FieldHeading name={name} />
        <input
          style={inputStyle}
          type="number"
          min="1"
          value={form.priority}
          onChange={(e) => update('priority', e.target.value)}
          placeholder={meta.placeholder}
        />
      </label>
    );
  }

  if (name === 'attrRequired' || name === 'allowRelative' || name === 'required') {
    return (
      <label
        key={name}
        style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12 }}
      >
        <input
          type="checkbox"
          checked={form[name]}
          onChange={(e) => update(name, e.target.checked)}
        />
        <FieldHeading name={name} />
      </label>
    );
  }

  if (name === 'description') {
    return (
      <label key={name} style={fieldStyle}>
        <FieldHeading name={name} />
        <textarea
          style={inputStyle}
          rows={2}
          value={form.description}
          onChange={(e) => update('description', e.target.value)}
          placeholder={meta.placeholder}
        />
      </label>
    );
  }

  if (name === 'defaultValueText') {
    if (isBooleanDefaultField(form)) {
      const isTrue = String(form.defaultValueText).trim().toLowerCase() === 'true';
      return (
        <div key={name} style={fieldStyle}>
          <FieldHeading name={name} suffix=" (boolean)" />
          <button
            type="button"
            role="switch"
            aria-checked={isTrue}
            onClick={() => update('defaultValueText', isTrue ? 'false' : 'true')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              width: 'fit-content',
              padding: '3px 8px 3px 3px',
              borderRadius: 999,
              border: '1px solid #c9d1d9',
              background: isTrue ? '#029cfd' : '#e6ebf1',
              color: isTrue ? '#fff' : '#2e3438',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: 16,
                height: 16,
                borderRadius: '50%',
                background: '#fff',
                boxShadow: '0 1px 2px rgba(0, 0, 0, 0.2)',
                transform: isTrue ? 'translateX(2px)' : 'translateX(0)',
                transition: 'transform 120ms ease',
              }}
            />
            <span>{isTrue ? 'True' : 'False'}</span>
          </button>
        </div>
      );
    }

    return (
      <label key={name} style={fieldStyle}>
        <FieldHeading
          name={name}
          suffix={` (${form.type === 'array' || form.type === 'object' ? 'JSON' : form.type})`}
        />
        <textarea
          style={inputStyle}
          rows={2}
          value={form.defaultValueText}
          onChange={(e) => update('defaultValueText', e.target.value)}
          placeholder={
            form.type === 'array'
              ? '[]'
              : form.type === 'object'
                ? '{}'
                : meta.placeholder
          }
        />
      </label>
    );
  }

  if (name === 'optionsText' || name === 'labelsText') {
    return (
      <label key={name} style={fieldStyle}>
        <FieldHeading name={name} />
        <textarea
          style={inputStyle}
          rows={3}
          value={form[name]}
          onChange={(e) => update(name, e.target.value)}
          placeholder={meta.placeholder}
        />
      </label>
    );
  }

  if (name === 'ifArg') {
    return (
      <label key={name} style={fieldStyle}>
        <FieldHeading name={name} />
        <input
          style={inputStyle}
          value={form.ifArg}
          onChange={(e) => update('ifArg', e.target.value)}
          list="caweb-existing-arg-keys"
          placeholder={meta.placeholder}
        />
        <datalist id="caweb-existing-arg-keys">
          {attrKeys.map((k) => (
            <option key={k} value={k} />
          ))}
        </datalist>
      </label>
    );
  }

  if (name === 'ifValueText') {
    return (
      <label key={name} style={fieldStyle}>
        <FieldHeading name={name} />
        <input
          style={inputStyle}
          value={form.ifValueText}
          onChange={(e) => update('ifValueText', e.target.value)}
          placeholder={
            form.ifOperator === 'truthy' || form.ifOperator === 'exists'
              ? 'true (or false)'
              : meta.placeholder
          }
        />
      </label>
    );
  }

  if (name === 'itemField') {
    return (
      <label key={name} style={fieldStyle}>
        <FieldHeading name={name} />
        <input
          style={inputStyle}
          value={form.itemField}
          onChange={(e) => update('itemField', e.target.value)}
          disabled={form.type !== 'array'}
          placeholder={meta.placeholder}
        />
      </label>
    );
  }

  if (name === 'attrsClassnamesText' || name === 'attrsStyleText') {
    return (
      <label key={name} style={fieldStyle}>
        <FieldHeading name={name} />
        <textarea
          style={{ ...inputStyle, fontFamily: 'monospace' }}
          rows={name === 'attrsClassnamesText' ? 3 : 2}
          value={form[name]}
          onChange={(e) => update(name, e.target.value)}
          placeholder={meta.placeholder}
        />
      </label>
    );
  }

  return (
    <label key={name} style={fieldStyle}>
      <FieldHeading name={name} />
      <input
        style={inputStyle}
        value={form[name]}
        onChange={(e) => update(name, e.target.value)}
        placeholder={meta.placeholder}
      />
    </label>
  );
}

function SectionFieldset({ sectionName, form, update, attrKeys }) {
  const sec = sectionMeta(sectionName);
  if (!sec.enabled) return null;

  const fields = getOrderedSectionFields(sectionName);
  return (
    <fieldset style={fieldsetStyle}>
      <legend style={legendStyle}>{sec.legend}</legend>
      {fields.map((name) => renderField(name, form, update, attrKeys))}
    </fieldset>
  );
}

export function CoreControlSection({ form, update }) {
  return <SectionFieldset sectionName="core" form={form} update={update} />;
}

export function OptionsAndConditionSection({ form, update, attrKeys }) {
  const optSec = sectionMeta('options');
  const condSec = sectionMeta('condition');
  if (!optSec.enabled && !condSec.enabled) return null;

  return (
    <div style={{ display: 'grid', gap: 10, width: '100%', minWidth: 0 }}>
      <SectionFieldset
        sectionName="options"
        form={form}
        update={update}
        attrKeys={attrKeys}
      />
      <SectionFieldset
        sectionName="condition"
        form={form}
        update={update}
        attrKeys={attrKeys}
      />
    </div>
  );
}

export function ValidationSection({ form, update }) {
  return <SectionFieldset sectionName="validation" form={form} update={update} />;
}

export function DiviMappingSection({ form, update }) {
  return <SectionFieldset sectionName="divi" form={form} update={update} />;
}

export function HtmlAttrsSection({ form, update }) {
  return <SectionFieldset sectionName="attrs" form={form} update={update} />;
}
