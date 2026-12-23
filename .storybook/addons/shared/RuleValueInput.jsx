import React, { useEffect, useState } from 'react';
import { fieldStyle, inputStyle } from './styles.js';

function NumberRuleValue({ value, onChange }) {
  const [draft, setDraft] = useState(Number.isFinite(value) ? String(value) : '');
  useEffect(() => {
    if (Number.isFinite(value) && (!draft.trim() || Number(draft) !== value)) {
      setDraft(String(value));
    }
  }, [value]);

  return (
    <input
      style={inputStyle}
      inputMode="decimal"
      value={draft}
      onChange={(e) => {
        const next = e.target.value;
        setDraft(next);
        onChange(next.trim() ? Number(next) : NaN);
      }}
    />
  );
}

export function RuleValueInput({ value, onChange, label }) {
  // JSON-backed drafts represent incomplete numeric values as null.
  const valueType = value === null ? 'number' : typeof value;
  return (
    <div style={fieldStyle}>
      <label>
        {label} value type
        <select
          style={inputStyle}
          value={valueType}
          onChange={(e) => onChange(e.target.value === 'number' ? 0 : e.target.value === 'boolean' ? false : '')}
        >
          <option value="string">Text</option>
          <option value="number">Number</option>
          <option value="boolean">Boolean</option>
        </select>
      </label>
      <label>
        {label} value
        {valueType === 'boolean' ? (
          <select style={inputStyle} value={String(value)} onChange={(e) => onChange(e.target.value === 'true')}>
            <option value="true">true</option>
            <option value="false">false</option>
          </select>
        ) : valueType === 'number' ? (
          <NumberRuleValue value={value} onChange={onChange} />
        ) : (
          <input style={inputStyle} value={value} onChange={(e) => onChange(e.target.value)} />
        )}
      </label>
    </div>
  );
}
