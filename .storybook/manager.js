// .storybook/manager.js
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

const findSharedParent = (buttons) => {
  let nodes = [...buttons];

  while (nodes.every((el) => el?.parentElement)) {
    const parents = new Set(nodes.map((el) => el.parentElement));
    if (parents.size === 1) {
      return nodes[0].parentElement;
    }
    nodes = nodes.map((el) => el.parentElement);
  }

  return null;
};

const setImportant = (el, prop, value) => {
  if (el.style.getPropertyValue(prop) !== value || el.style.getPropertyPriority(prop) !== 'important') {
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

  const buttons = Array.from(document.querySelectorAll('button')).filter((btn) =>
    HEADER_RE.test(btn.textContent || '')
  );

  if (buttons.length >= 2) {
    const parent = findSharedParent(buttons);
    if (parent) {
      const table = parent.closest('table');
      if (table) {
        setImportant(table, 'display', 'block');
        setImportant(table, 'width', '100%');
        const thead = table.querySelector('thead');
        if (thead) {
          setImportant(thead, 'display', 'table');
          setImportant(thead, 'width', '100%');
          setImportant(thead, 'table-layout', 'fixed');
        }
      }

      setImportant(parent, 'display', 'flex');
      setImportant(parent, 'flex-direction', 'column');
      setImportant(parent, 'align-items', 'stretch');
      setImportant(parent, 'width', '100%');

      const isTableBody = parent.tagName === 'TBODY';
      const children = Array.from(parent.children);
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

        setImportant(child, 'width', '100%');
        setImportant(child, 'box-sizing', 'border-box');

        if (isTableBody) {
          setImportant(child, 'display', 'table');
          setImportant(child, 'table-layout', 'fixed');
        }
      }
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
