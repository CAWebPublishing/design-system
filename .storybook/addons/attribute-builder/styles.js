// .storybook/addons/attribute-builder/styles.js
export const formStyle = {
  width: '100%',
  height: '100%',
  overflowY: 'auto',
  overflowX: 'hidden',
  boxSizing: 'border-box',
  padding: '12px 12px 24px',
  display: 'grid',
  gap: 10,
  gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
  alignItems: 'start',
  alignContent: 'start',
};

export const fieldStyle = {
  display: 'grid',
  gap: 4,
  fontSize: 12,
  width: '100%',
  minWidth: 0,
};

export const inputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '5px 8px',
  border: '1px solid #c7ccd1',
  borderRadius: 4,
  fontSize: 12,
  fontFamily: 'inherit',
};

export const fieldsetStyle = {
  border: '1px solid #d9dee3',
  borderRadius: 6,
  padding: 10,
  display: 'grid',
  gap: 8,
  margin: 0,
  width: '100%',
  minWidth: 0,
  boxSizing: 'border-box',
};

export const legendStyle = {
  fontSize: 12,
  fontWeight: 600,
};
