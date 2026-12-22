// .storybook/addons/panel-split/styles.js
import builderConfig from './builder.json';

const EDGE_PADDING = builderConfig.contextMenu?.edgePadding ?? 8;
const MENU_WIDTH = builderConfig.contextMenu?.width ?? 225;
const DIVIDER_WIDTH = builderConfig.resize?.dividerWidth ?? 5;

export const contextMenuStyle = (x, y) => ({
  position: 'fixed',
  top: Math.max(EDGE_PADDING, y),
  left: Math.max(EDGE_PADDING, x),
  zIndex: 99999,
  minWidth: MENU_WIDTH,
  padding: 4,
  background: '#fff',
  border: '1px solid #c9d1d9',
  borderRadius: 6,
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14)',
  fontSize: 12,
});

export const contextMenuHeaderStyle = {
  padding: '4px 8px',
  fontSize: 11,
  fontWeight: 700,
  color: '#57606a',
  borderBottom: '1px solid #eaeef2',
  marginBottom: 4,
};

export const contextMenuItemStyle = {
  display: 'block',
  width: '100%',
  textAlign: 'left',
  padding: '6px 8px',
  border: 'none',
  background: 'transparent',
  borderRadius: 4,
  fontSize: 12,
  cursor: 'pointer',
};

export const contextMenuDividerStyle = {
  height: 1,
  background: '#eaeef2',
  margin: '4px 0',
};

export const panelRootStyle = {
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  width: '100%',
  minWidth: 0,
  overflow: 'hidden',
  background: '#fff',
};

export const toolbarStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  padding: '6px 10px',
  borderBottom: '1px solid #d9dee3',
  background: '#f6f8fa',
  fontSize: 12,
  flexShrink: 0,
};

export const toolbarSelectStyle = {
  padding: '2px 6px',
  fontSize: 12,
};

export const toolbarButtonStyle = {
  padding: '2px 7px',
  fontSize: 12,
  cursor: 'pointer',
};

export const panesRowStyle = {
  display: 'flex',
  flex: '1 1 auto',
  minHeight: 0,
  minWidth: 0,
  overflow: 'hidden',
};

export const leftPaneStyle = (ratio) => ({
  width: `${ratio}%`,
  minWidth: 0,
  height: '100%',
  overflow: 'auto',
});

export const dividerStyle = {
  width: DIVIDER_WIDTH,
  flexShrink: 0,
  cursor: 'col-resize',
  background: '#e1e6eb',
};

export const rightPaneStyle = {
  flex: '1 1 0%',
  minWidth: 0,
  height: '100%',
  overflow: 'auto',
};

export const popoutBodyStyle = {
  flex: '1 1 auto',
  minHeight: 0,
  minWidth: 0,
  overflow: 'auto',
};

export const popoutNoticeStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: 16,
  fontSize: 12,
  color: '#24292f',
};
