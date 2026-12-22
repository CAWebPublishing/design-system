// .storybook/addons/element-builder/styles.js
import {
  formStyle,
  fieldStyle,
  inputStyle,
  fieldsetStyle,
  legendStyle,
} from '../attribute-builder/styles.js';

export { formStyle, fieldStyle, inputStyle, fieldsetStyle, legendStyle };

export const fullRowStyle = {
  gridColumn: '1 / -1',
  display: 'flex',
  gap: 8,
  alignItems: 'center',
  flexWrap: 'wrap',
  width: '100%',
};

export const targetRowStyle = {
  display: 'flex',
  gap: 6,
  flexWrap: 'wrap',
  width: '100%',
};

export const growInputStyle = (flexBasis) => ({
  ...inputStyle,
  width: 'auto',
  flex: `1 1 ${flexBasis}px`,
  minWidth: 0,
});

export const livePreviewLabelStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  fontSize: 12,
  marginLeft: 'auto',
};

export const panelsRowStyle = (isWide) => ({
  gridColumn: '1 / -1',
  display: 'flex',
  flexDirection: isWide ? 'row' : 'column',
  flexWrap: 'nowrap',
  alignItems: isWide ? 'stretch' : 'start',
  gap: 10,
  width: '100%',
  minWidth: 0,
});

export const sidePaneStyle = (isWide, width) => ({
  ...fieldsetStyle,
  flex: isWide ? `0 0 ${width}px` : 'none',
  width: isWide ? width : '100%',
});

export const previewPaneStyle = (isWide) => ({
  ...fieldsetStyle,
  flex: isWide ? '1 1 0%' : 'none',
  width: isWide ? 'auto' : '100%',
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
});

export const treeListStyle = {
  display: 'grid',
  gap: 4,
};

export const treeNodeButtonStyle = (depth, activeRow) => ({
  textAlign: 'left',
  padding: `4px 8px 4px ${8 + depth * 14}px`,
  border: activeRow ? '1px solid #046b99' : '1px solid #d9dee3',
  background: activeRow ? '#e6f4fa' : '#fff',
  borderRadius: 4,
  fontFamily: 'monospace',
  fontSize: 12,
  cursor: 'pointer',
});

export const treeActionsStyle = {
  display: 'flex',
  gap: 6,
  flexWrap: 'wrap',
};

export const monoTextareaStyle = {
  ...inputStyle,
  fontFamily: 'monospace',
};

export const detailsStyle = {
  fontSize: 12,
};

export const detailsSummaryStyle = {
  cursor: 'pointer',
  fontWeight: 600,
};

export const extraAttrsListStyle = {
  display: 'grid',
  gap: 6,
  marginTop: 6,
};

export const extraAttrItemStyle = {
  display: 'grid',
  gap: 2,
};

export const extraAttrRowStyle = {
  display: 'flex',
  gap: 4,
};

export const extraAttrNameInputStyle = (hasError) => ({
  ...inputStyle,
  flex: '1 1 42%',
  minWidth: 0,
  borderColor: hasError ? '#c92a2a' : undefined,
});

export const extraAttrValueInputStyle = {
  ...inputStyle,
  flex: '1 1 48%',
  minWidth: 0,
};

export const errorTextStyle = {
  color: '#c92a2a',
};

export const previewTabsStyle = {
  display: 'flex',
  gap: 6,
};

export const previewTabButtonStyle = (isActive) => ({
  fontWeight: isActive ? 700 : 400,
});

export const previewPreStyle = {
  margin: 0,
  padding: 8,
  flex: '1 1 auto',
  minHeight: 160,
  background: '#f6f8fa',
  border: '1px solid #d9dee3',
  borderRadius: 4,
  fontSize: 11,
  overflow: 'auto',
};
