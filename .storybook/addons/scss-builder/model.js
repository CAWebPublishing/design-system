import scss from 'postcss-scss';
import selectorParser from 'postcss-selector-parser';

function nestedSelectors(selector) {
  if (selector.includes('#{') || selector.includes('$') || selector.includes('/*')) return [selector];
  const parsed = selectorParser().astSync(selector);
  let hasParent = false;
  parsed.walkNesting(() => { hasParent = true; });
  if (parsed.nodes.length !== 1 || hasParent) return [selector];
  const nodes = parsed.nodes[0].nodes;
  if (nodes.at(-1)?.type === 'combinator' ||
      nodes.some((node, index) => node.type === 'combinator' && nodes[index - 1]?.type === 'combinator')) {
    throw new Error('A selector must not contain consecutive or trailing combinators.');
  }
  const selectors = [];
  let compound = [];
  let combinator = '';
  const appendCompound = () => {
    if (!compound.length) return;
    const pseudo = compound.findIndex((node) => node.type === 'pseudo');
    const base = pseudo > 0 ? compound.slice(0, pseudo) : compound;
    selectors.push(`${combinator ? `${combinator} ` : ''}${base.map((node) => node.toString()).join('').trim()}`);
    if (pseudo > 0) selectors.push(`&${compound.slice(pseudo).map((node) => node.toString()).join('').trim()}`);
    compound = [];
  };
  for (const node of nodes) {
    if (node.type === 'combinator') {
      appendCompound();
      combinator = node.value.trim();
    } else {
      compound.push(node);
    }
  }
  appendCompound();
  return selectors;
}

function formatNestedRule(container, indent) {
  container.raws.between = ' ';
  container.raws.after = `\n${indent}`;
  container.raws.semicolon = true;
  for (const node of container.nodes) {
    node.raws.before = `\n${indent}  `;
    if (node.type === 'decl') node.raws.between = ': ';
    if (node.nodes) formatNestedRule(node, `${indent}  `);
  }
}

function nestRule(rule) {
  const rawSelector = rule.raws.selector;
  if (rawSelector?.value === rule.selector && rawSelector.raw.includes('/*')) return;
  const selectors = nestedSelectors(rule.selector);
  if (selectors.length < 2) return;
  const before = rule.raws.before || '';
  rule.selector = selectors.at(-1);
  let outer = rule;
  for (const selector of selectors.slice(0, -1).reverse()) {
    const wrapper = rule.clone({ selector, nodes: [] });
    outer.replaceWith(wrapper);
    wrapper.append(outer);
    outer = wrapper;
  }
  outer.raws.before = before;
  const indent = before.match(/(?:^|\n)([ \t]*)$/)?.[1] || '';
  formatNestedRule(outer, indent);
}

function preserveFinalSemicolon(container, source) {
  const last = container.nodes.at(-1);
  if (last?.type === 'decl' && last.source?.end) {
    container.raws.semicolon = source[last.source.end.offset - 1] === ';';
  }
}

export function parseStyles(source) {
  const root = scss.parse(source);
  const rules = [];
  root.walkRules((rule) => {
    const parents = [];
    for (let node = rule.parent; node && node.type !== 'root'; node = node.parent) {
      parents.unshift(node.type === 'rule' ? node.selector : `@${node.name} ${node.params}`.trim());
    }
    rules.push({
      offset: rule.source.start.offset,
      selector: rule.selector,
      context: parents.join(' > '),
      block: rule.toString(scss),
      declarations: rule.nodes
        .filter((node) => node.type === 'decl' && !node.prop.startsWith('$'))
        .map((node) => ({ offset: node.source.start.offset, property: node.prop, value: node.value, important: node.important })),
    });
  });
  return rules;
}

export function updateRule(source, offset, selector, declarations, sectionName) {
  const root = scss.parse(source);
  let selected;
  root.walkRules((rule) => {
    if (rule.source.start.offset === offset) selected = rule;
  });
  if (!selected) throw new Error('The selected rule no longer exists. Select it again.');
  if (!selector.trim()) throw new Error('A selector is required.');
  if (declarations.some(({ property, value }) => !property.trim() || !value.trim())) {
    throw new Error('Each declaration needs a property and a value.');
  }
  selected.selector = selector;
  const existing = selected.nodes.filter((node) => node.type === 'decl' && !node.prop.startsWith('$'));
  existing.forEach((node) => {
    const next = declarations.find((declaration) => declaration.offset === node.source.start.offset);
    if (!next) node.remove();
    else {
      node.prop = next.property;
      node.value = next.value;
      node.important = next.important;
    }
  });
  for (const declaration of declarations.filter((item) => item.offset === undefined)) {
    selected.append({ prop: declaration.property, value: declaration.value, important: declaration.important });
  }
  preserveFinalSemicolon(selected, source);
  if (selected.nodes.at(-1)?.type === 'decl' && !selected.nodes.at(-1).source) {
    selected.raws.semicolon = true;
  }
  let section = selected;
  while (section.parent && section.parent.type !== 'root') section = section.parent;
  const description = section.type === 'rule' ? section.selector : `${section.name} ${section.params}`;
  nestRule(selected);
  while (section.parent && section.parent.type !== 'root') section = section.parent;
  const result = root.toString(scss);
  scss.parse(result);
  return markEditedSection(source, result, section, sectionName, description);
}

function markEditedSection(source, result, section, sectionName, description) {
  if (result === source) return source;
  const start = section.source.start.offset;
  const end = section.source.end.offset;
  const markers = [...source.matchAll(/^[ \t]*\/\/ scss-docs-(start|end) ([^\r\n]+)[ \t]*$/gm)];
  const open = [];
  for (const marker of markers) {
    if (marker.index >= start) break;
    if (marker[1] === 'start') open.push(marker[2].trim());
    else if (open.at(-1) === marker[2].trim()) open.pop();
  }
  const enclosed = open.some((name) =>
    markers.some((marker) => marker.index >= end && marker[1] === 'end' && marker[2].trim() === name));
  if (!enclosed) {
    const updated = scss.parse(result);
    const matching = updated.nodes.find((node) => node.source.start.offset === start);
    if (!matching) throw new Error('Unable to mark the edited SCSS section.');
    const after = matching.source.end.offset;
    const markerDescription = description ?? (matching.type === 'rule' ? matching.selector : `${matching.name} ${matching.params}`);
    const name = nextSectionName(result, sectionName, markerDescription);
    return `${result.slice(0, start)}// scss-docs-start ${name}\n${result.slice(start, after)}\n// scss-docs-end ${name}${result.slice(after)}`;
  }
  return result;
}

export function removeRule(source, offset, sectionName) {
  const root = scss.parse(source);
  let selected;
  root.walkRules((rule) => {
    if (rule.source.start.offset === offset) selected = rule;
  });
  if (!selected) throw new Error('The selected rule no longer exists. Select it again.');
  const parent = selected.parent;
  let section = parent;
  while (section.parent && section.parent.type !== 'root') section = section.parent;
  selected.remove();
  preserveFinalSemicolon(parent, source);
  const result = root.toString(scss);
  return section.type === 'root' ? result : markEditedSection(source, result, section, sectionName);
}

function nextSectionName(source, sectionName, description) {
  if (typeof sectionName !== 'string' || !sectionName.trim() || /[\r\n]/.test(sectionName)) {
    throw new Error('A valid SCSS documentation section name is required.');
  }
  const prefix = sectionName.trim();
  let slug = description.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const parts = slug.split('-');
  for (let length = parts.length; length > 0; length -= 1) {
    const component = parts.slice(0, length).join('-');
    if (component && (prefix === component || prefix.endsWith(`-${component}`))) {
      slug = slug.replace(new RegExp(`(^|-)${component}(?=-|$)`, 'g'), '$1')
        .replace(/-+/g, '-').replace(/^-|-$/g, '');
      break;
    }
  }
  const base = `${prefix}-${slug || 'root'}`;
  const names = new Set([...source.matchAll(/^[ \t]*\/\/ scss-docs-(?:start|end) ([^\r\n]+)[ \t]*$/gm)]
    .map((match) => match[1].trim()));
  let index = 1;
  let name = base;
  while (names.has(name)) name = `${base}-${++index}`;
  return name;
}

export function addRule(source, selector, declarations, sectionName) {
  if (!selector.trim()) throw new Error('A selector is required.');
  if (declarations.some(({ property, value }) => !property.trim() || !value.trim())) {
    throw new Error('Each declaration needs a property and a value.');
  }
  const name = nextSectionName(source, sectionName, selector);
  const body = declarations.map(({ property, value, important }) =>
    `  ${property}: ${value}${important ? ' !important' : ''};`).join('\n');
  const addition = `// scss-docs-start ${name}\n${selector} {\n${body}${body ? '\n' : ''}}\n// scss-docs-end ${name}\n`;
  const added = scss.parse(addition);
  nestRule(added.nodes.find((node) => node.type === 'rule'));
  const result = `${source}${source && !source.endsWith('\n') ? '\n' : ''}${source ? '\n' : ''}${added.toString(scss)}`;
  scss.parse(result);
  return result;
}

export function addNestedRule(source, offset, selector, declarations, sectionName) {
  const root = scss.parse(source);
  let selected;
  root.walkRules((rule) => {
    if (rule.source.start.offset === offset) selected = rule;
  });
  if (!selected) throw new Error('The selected rule no longer exists. Select it again.');
  const addition = scss.parse(addRule('', selector, declarations, sectionName));
  const nodes = addition.nodes.filter((node) => node.type !== 'comment');
  if (nodes.length !== 1 || nodes[0].type !== 'rule') {
    throw new Error('Enter a single nested rule selector and valid declarations.');
  }
  const child = nodes[0];
  let depth = 0;
  for (let node = selected.parent; node && node.type !== 'root'; node = node.parent) depth += 1;
  const indent = '  '.repeat(depth);
  child.raws.before = `\n${indent}  `;
  formatNestedRule(child, `${indent}  `);
  selected.append(child);
  selected.raws.after = `\n${indent}`;
  let section = selected;
  while (section.parent && section.parent.type !== 'root') section = section.parent;
  const result = root.toString(scss);
  scss.parse(result);
  return markEditedSection(source, result, section, sectionName);
}
