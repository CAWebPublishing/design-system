// .storybook/addons/attribute-builder/styles.js
export const formStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
  gap: 10,
  padding: 12,
  alignItems: 'start',
  alignContent: 'start',
  boxSizing: 'border-box',
  width: '100%',
  maxWidth: '100%',
  height: '100%',
  maxHeight: '100%',
  overflowY: 'auto',
  overflowX: 'hidden',
};

export const fieldsetStyle = {
  display: 'grid',
  gap: 8,
  margin: 0,
  padding: 10,
  minWidth: 0,
  width: '100%',
  boxSizing: 'border-box',
  border: '1px solid #d9dee3',
  borderRadius: 6,
};

export const legendStyle = {
  padding: '0 4px',
  fontSize: 12,
  fontWeight: 700,
};

export const fieldStyle = {
  display: 'grid',
  gap: 4,
  minWidth: 0,
  fontSize: 12,
};

export const inputStyle = {
  width: '100%',
  minWidth: 0,
  boxSizing: 'border-box',
  padding: '4px 6px',
  fontSize: 12,
};
