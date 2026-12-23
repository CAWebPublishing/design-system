import React from 'react';
import { getClassRuleOperator, setClassRuleOperator } from '../element-builder/treeModel.js';
import { RuleValueInput } from './RuleValueInput.jsx';
import { fieldStyle, inputStyle } from './styles.js';

const itemStyle = { display: 'grid', gap: 2 };

export function ClassnamesEditor({
  entries, onChange, attributeKeys = [], defaultAttribute = '', allowAttributeSelection = true,
  staticPlaceholder = 'class-name or class-{{attrKey}}', validateEntry, readOnly = false,
}) {
  const updateEntry = (index, update) => onChange(entries.map((entry, i) => i === index ? update(entry) : entry));
  return (
    <fieldset disabled={readOnly} style={{ display: 'grid', gap: 6, border: 0, padding: 0, margin: 0, minWidth: 0 }}>
      {entries.map((entry, index) => {
        const conditional = entry && typeof entry === 'object' && !Array.isArray(entry);
        const error = validateEntry(entry);
        return (
          <div key={index} style={itemStyle}>
            <div style={{ display: 'flex', gap: 4 }}>
              <label style={fieldStyle}>
                Class {index + 1} type
                <select
                  style={inputStyle}
                  value={conditional ? 'conditional' : 'static'}
                  onChange={(e) => updateEntry(index, () => e.target.value === 'conditional' ? { when: '', class: '' } : '')}
                >
                  <option value="static">Static</option>
                  <option value="conditional">Conditional</option>
                </select>
              </label>
              {!readOnly && <button type="button" aria-label={`Remove class ${index + 1}`} onClick={() => onChange(entries.filter((_, i) => i !== index))}>
                ×
              </button>}
            </div>
            {conditional ? (
              <>
                {allowAttributeSelection ? (
                  <label style={fieldStyle}>
                    Attribute
                    <select
                      style={inputStyle}
                      value={entry.attr || ''}
                      onChange={(e) => updateEntry(index, (rule) => {
                        const { attr, ...rest } = rule;
                        return e.target.value ? { ...rest, attr: e.target.value } : rest;
                      })}
                    >
                      <option value="">{defaultAttribute ? `Use default (${defaultAttribute})` : 'Select an attribute'}</option>
                      {entry.attr && !attributeKeys.includes(entry.attr) && <option value={entry.attr}>{entry.attr} (not in attributes)</option>}
                      {attributeKeys.map((key) => <option key={key} value={key}>{key}</option>)}
                    </select>
                  </label>
                ) : <small>Controlling attribute: {defaultAttribute || 'Enter an attribute key'}</small>}
                <label style={fieldStyle}>
                  Operator
                  <select
                    style={inputStyle}
                    value={getClassRuleOperator(entry)}
                    onChange={(e) => updateEntry(index, (rule) => setClassRuleOperator(rule, e.target.value))}
                  >
                    {!getClassRuleOperator(entry) && <option value="" disabled>Select an operator</option>}
                    <option value="when">Equal to</option>
                    <option value="notWhen">Not equal to</option>
                    {getClassRuleOperator(entry) === 'both' && <option value="both" disabled>Equal and not equal (existing rule)</option>}
                  </select>
                </label>
                {['when', 'notWhen'].filter((condition) => Object.hasOwn(entry, condition)).map((condition) => (
                  <RuleValueInput
                    key={condition}
                    value={entry[condition]}
                    label={condition === 'when' ? 'When equal to' : 'When not equal to'}
                    onChange={(value) => updateEntry(index, (rule) => ({ ...rule, [condition]: value }))}
                  />
                ))}
                <label style={fieldStyle}>
                  Class name (optional {'{{value}}'})
                  <input
                    style={inputStyle}
                    value={entry.template ?? entry.class ?? ''}
                    placeholder="class-name or class-{{value}}"
                    onChange={(e) => updateEntry(index, (rule) => ({
                      ...rule,
                      [Object.hasOwn(rule, 'template') ? 'template' : 'class']: e.target.value,
                    }))}
                  />
                </label>
              </>
            ) : (
              <label style={fieldStyle}>
                Class name
                <input
                  style={inputStyle}
                  value={typeof entry === 'string' ? entry : JSON.stringify(entry)}
                  placeholder={staticPlaceholder}
                  onChange={(e) => updateEntry(index, () => e.target.value)}
                />
              </label>
            )}
            {error && <small role="status" style={{ color: '#b42318' }}>{error}</small>}
          </div>
        );
      })}
      {!readOnly && <button type="button" onClick={() => onChange([...entries, ''])}>+ Add Class</button>}
    </fieldset>
  );
}
