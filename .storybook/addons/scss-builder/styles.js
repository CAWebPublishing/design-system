import { previewPreStyle } from '../shared/styles.js';

export {
  formStyle,
  fieldStyle,
  inputStyle,
  legendStyle,
  panelsRowStyle,
  sidePaneStyle,
  previewPaneStyle,
  previewTabsStyle,
  previewTabButtonStyle,
} from '../shared/styles.js';

export const toolbarStyle = {
  display: 'flex',
  gap: 8,
  alignItems: 'center',
  flexWrap: 'wrap',
  gridColumn: '1 / -1',
};

export const textareaStyle = {
  ...previewPreStyle,
  width: '100%',
  boxSizing: 'border-box',
  fontFamily: 'monospace',
  resize: 'none',
};

export const rowStyle = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: 6,
};

export const declarationActionsStyle = {
  display: 'flex',
  gap: 6,
  alignItems: 'center',
  justifyContent: 'space-between',
};
