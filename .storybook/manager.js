// .storybook/manager.js
import './addons/attribute-builder/index.jsx';
import './addons/element-builder/index.jsx';
import './addons/scss-builder/index.jsx';
import './addons/panel-split/index.jsx';


const HEADER_RE = /^(?:Hide|Show)\s+(\u200B+)/;
const ERROR_ATTR = 'data-caweb-control-error';

const normalizeLabel = (text = '') =>
  text.replace(/\u200B/g, '').replace(/\s+/g, ' ').trim();

const getHeaderPriority = (node) => {
  const buttons = node.querySelectorAll('button');
  for (const btn of buttons) {
    const match = (btn.textContent || '').match(HEADER_RE);
    if (match) {
      return match[1].length;
    }
  }
  return null;
};

const setImportant = (el, prop, value) => {
  if (
    el.style.getPropertyValue(prop) !== value ||
    el.style.getPropertyPriority(prop) !== 'important'
  ) {
    el.style.setProperty(prop, value, 'important');
  }
};

let observer;

const highlightInvalidControls = () => {
  const errors = window.__CAWEB_CONTROL_ERRORS__ || {};
  const errorEntries = Object.entries(errors);

  document.querySelectorAll(`[${ERROR_ATTR}]`).forEach((el) => {
    el.removeAttribute(ERROR_ATTR);
    el.style.removeProperty('background-color');
    Array.from(el.children).forEach((cell) => {
      cell.style.removeProperty('border-top');
      cell.style.removeProperty('border-bottom');
      cell.style.removeProperty('border-left');
      cell.style.removeProperty('border-right');
      cell.style.removeProperty('background-color');
    });
    el.querySelectorAll('.caweb-control-error-msg').forEach((msg) => msg.remove());
  });

  if (errorEntries.length === 0) {
    return;
  }

  document.querySelectorAll('tr, [role="row"]').forEach((row) => {
    const cells = Array.from(row.children);
    if (cells.length === 0) {
      return;
    }

    const firstCellText = normalizeLabel(cells[0].textContent);
    const matched = errorEntries.find(([name]) => {
      const target = normalizeLabel(name);
      return firstCellText === target || firstCellText.startsWith(`${target} `);
    });

    if (!matched) {
      return;
    }

    const [, message] = matched;
    row.setAttribute(ERROR_ATTR, 'true');

    cells.forEach((cell, idx) => {
      cell.style.setProperty('border-top', '2px solid #b3261e', 'important');
      cell.style.setProperty('border-bottom', '2px solid #b3261e', 'important');
      if (idx === 0) {
        cell.style.setProperty('border-left', '2px solid #b3261e', 'important');
      }
      if (idx === cells.length - 1) {
        cell.style.setProperty('border-right', '2px solid #b3261e', 'important');
      }
      cell.style.setProperty('background-color', 'rgba(179, 38, 30, 0.06)', 'important');
    });

    const input = row.querySelector('input, textarea, select');
    if (input?.parentElement) {
      const note = document.createElement('div');
      note.className = 'caweb-control-error-msg';
      note.textContent = message;
      note.style.cssText = 'color:#b3261e;font-size:11px;margin-top:4px;';
      input.parentElement.appendChild(note);
    }
  });
};

const syncControlsPanel = () => {
  observer.disconnect();

  const tables = Array.from(document.querySelectorAll('table')).filter((table) => {
    const headerText = normalizeLabel(table.querySelector('thead')?.textContent || '');
    return headerText.includes('Name') && headerText.includes('Control');
  });

  for (const table of tables) {
    setImportant(table, 'display', 'block');
    setImportant(table, 'width', '100%');

    const thead = table.querySelector('thead');
    if (thead) {
      setImportant(thead, 'display', 'table');
      setImportant(thead, 'width', '100%');
      setImportant(thead, 'table-layout', 'fixed');
    }

    const tbody = table.querySelector('tbody');
    if (!tbody) {
      continue;
    }

    setImportant(tbody, 'display', 'flex');
    setImportant(tbody, 'flex-direction', 'column');
    setImportant(tbody, 'align-items', 'stretch');
    setImportant(tbody, 'width', '100%');

    const children = Array.from(tbody.children);
    let currentOrder = 0;
    let rowIndex = 0;

    for (const child of children) {
      const priority = getHeaderPriority(child);
      if (priority !== null) {
        currentOrder = priority * 1000;
        rowIndex = 0;
      } else {
        rowIndex += 1;
      }

      const nextOrder = String(currentOrder + rowIndex);
      if (child.style.order !== nextOrder) {
        child.style.order = nextOrder;
      }

      setImportant(child, 'display', 'table');
      setImportant(child, 'table-layout', 'fixed');
      setImportant(child, 'width', '100%');
      setImportant(child, 'box-sizing', 'border-box');
    }
  }

  highlightInvalidControls();

  observer.observe(document.documentElement, { childList: true, subtree: true });
};

observer = new MutationObserver(() => {
  requestAnimationFrame(syncControlsPanel);
});
observer.observe(document.documentElement, { childList: true, subtree: true });

window.addEventListener('caweb:control-errors', () => {
  requestAnimationFrame(syncControlsPanel);
});
