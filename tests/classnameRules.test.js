import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import test from 'node:test';
import { collectClassnameExpressions, evaluateClassnames, matchesCondition, validateClassnames } from '../.storybook/utils/classnameRules.js';
import { renderElementsToJsx, renderNodeToHtml, validateNode } from '../.storybook/utils/elementsApi.js';
import { getClassRuleOperator, setClassRuleOperator, interpolateWithArgs, interpolatedTextExpression, previewableElements, previewHtml, previewJsx, resolveLiveHtmlAttrs } from '../.storybook/addons/element-builder/treeModel.js';
import { buildModuleClassnamesJs, buildPhpClassnameSnippets } from '../scripts/divi/jsx-helpers.js';

const layoutRules = [
  { notWhen: 'custom', template: 'card-{{value}}' },
  { when: 'custom', class: 'card-default' },
  { when: 'custom', template: 'extra-{{value}}' },
];
const attributes = {
  attrs: { classnames: ['card', { attr: 'layout', when: 'custom', class: 'custom-root' }] },
  layout: { attrs: { classnames: layoutRules } },
};

test('validates root and attribute rules without accepting malformed rules', () => {
  assert.equal(validateClassnames(attributes.attrs.classnames, { root: true }), null);
  assert.equal(validateClassnames(layoutRules), null);
  assert.match(validateClassnames([{ when: 'custom', class: 'card' }], { root: true }), /attr/);
  assert.match(validateClassnames([{ when: 'custom', class: 'card', template: 'x' }]), /either/);
  assert.match(validateClassnames([{ when: {}, class: 'card' }]), /string, number, or boolean/);
  assert.match(validateClassnames([{ when: 'custom', class: 'card', unknown: true }]), /unsupported/);
});

test('evaluates every matching root and attribute rule, including falsy values', () => {
  assert.deepEqual(evaluateClassnames(attributes.attrs.classnames, { layout: 'custom' }), ['card', 'custom-root']);
  assert.deepEqual(evaluateClassnames(layoutRules, { layout: 'custom' }, 'layout'), ['card-default', 'extra-custom']);
  assert.deepEqual(evaluateClassnames(layoutRules, { layout: 'overstated' }, 'layout'), ['card-overstated']);
  assert.deepEqual(evaluateClassnames([{ when: false, template: 'value-{{value}}' }], { flag: false }, 'flag'), ['value-false']);
  assert.deepEqual(evaluateClassnames([{ when: false, class: 'value-{{value}}' }], { flag: false }, 'flag'), ['value-false']);
  assert.deepEqual(evaluateClassnames(layoutRules, {}, 'layout'), []);
  const expressions = collectClassnameExpressions(layoutRules, 'layout');
  const rendered = Function('values', `return [${expressions.join(',')}].filter(Boolean);`);
  assert.deepEqual(rendered({ layout: 'custom' }), ['card-default', 'extra-custom']);
});

test('element builder accepts and validates mixed element classnames', () => {
  const node = {
    tag: 'div',
    classBind: 'layout',
    attrs: {
      classnames: [
        'panel',
        { notWhen: 'custom', template: 'panel-{{value}}' },
        { when: 'custom', class: 'panel-custom' },
      ],
    },
    children: [],
  };
  assert.equal(validateNode(node, 'root', ['layout']), null);
  assert.match(validateNode({ ...node, classBind: '' }), /require a class rule attribute/);
  assert.match(validateNode(node, 'root', ['other']), /Unknown class rule attribute "layout"/);
  assert.equal(validateNode({ ...node, classBind: '', bind: 'layout' }, 'root', ['layout']), null);
  assert.match(validateNode({
    ...node,
    attrs: { classnames: [{ class: 'panel' }] },
  }), /requires when or notWhen/);
  assert.match(validateNode({
    ...node,
    attrs: { classnames: [{ when: {}, class: 'panel' }] },
  }), /string, number, or boolean/);
});

test('class operator selection preserves values and existing combined rules', () => {
  const rule = { attr: 'count', when: 0, notWhen: 1, class: 'match' };
  assert.equal(getClassRuleOperator(rule), 'both');
  assert.deepEqual(setClassRuleOperator(rule, 'when'), { attr: 'count', when: 0, class: 'match' });
  assert.deepEqual(setClassRuleOperator(rule, 'notWhen'), { attr: 'count', notWhen: 1, class: 'match' });
  assert.deepEqual(
    setClassRuleOperator({ attr: 'enabled', when: false, class: 'hidden' }, 'notWhen'),
    { attr: 'enabled', notWhen: false, class: 'hidden' }
  );
  assert.deepEqual(rule, { attr: 'count', when: 0, notWhen: 1, class: 'match' });
});

test('element output omits binding markers while keeping content and tag bindings', () => {
  const node = {
    tag: 'h4',
    tagBind: 'headingLevel',
    bind: 'title',
    text: 'Fallback',
    attrs: { classnames: [] },
    children: [],
  };
  const html = renderNodeToHtml(node);
  const preview = previewHtml([node], { title: 'Heading', headingLevel: 'h2' });
  assert.equal(html, '<h4>Fallback</h4>');
  assert.equal(preview, '<h2>Heading</h2>');
  for (const jsx of [previewJsx('example', [node]), renderElementsToJsx('example', [node])]) {
    assert.doesNotMatch(jsx, /data-(?:tag-)?bind/);
    assert.match(jsx, /values\.title \|\| "Fallback"/);
    assert.match(jsx, /values\.headingLevel/);
    assert.match(jsx, /<Tag0(?:\s|>)/);
  }
  assert.equal(node.bind, 'title');
  assert.equal(node.tagBind, 'headingLevel');
});

test('element inner text interpolates control values in previews and generated JSX', () => {
  const text = 'Hello {{name}}, {{name}}: {{count}} / {{missing}} ` ${literal} \\';
  const values = { name: 'Ada', count: 0, missing: null };
  const expected = 'Hello Ada, Ada: 0 /  ` ${literal} \\';
  const node = { tag: 'p', text, attrs: { classnames: [] }, children: [] };
  const expression = interpolatedTextExpression(text);

  assert.equal(Function('values', `return ${expression};`)(values), expected);
  assert.equal(previewHtml([node], values), `<p>${expected}</p>`);
  assert.match(renderNodeToHtml(node), /\{\{name\}\}/);
  for (const jsx of [previewJsx('example', [node], {}, values), renderElementsToJsx('example', [node])]) {
    assert.ok(jsx.includes(`{${expression}}`));
  }
  assert.match(previewJsx('example', [node], {}, values), /"name":"Ada"/);
  assert.match(previewJsx('example', [node], {}, values), /"count":0/);
});

test('interpolated inner text remains a fallback for bound content and works with children', () => {
  const node = {
    tag: 'div',
    bind: 'title',
    text: 'Hello {{name}}',
    attrs: { classnames: [] },
    children: [{ tag: 'span', text: '{{count}}', attrs: { classnames: [] }, children: [] }],
  };
  const expression = interpolatedTextExpression(node.text);
  assert.match(previewHtml([node], { title: '', name: 'Ada', count: false }), /Hello Ada[\s\S]*<span>false<\/span>/);
  assert.match(previewHtml([node], { title: 'Welcome', name: 'Ada' }), />\n  Welcome/);
  for (const jsx of [previewJsx('example', [node]), renderElementsToJsx('example', [node])]) {
    assert.ok(jsx.includes(`{values.title || ${expression}}`));
    assert.ok(jsx.includes(`{${interpolatedTextExpression('{{count}}')}}`));
  }
});

test('generated JSX renders interpolated text and bound fallbacks', async () => {
  const { transformAsync } = await import('@babel/core');
  const React = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const node = {
    tag: 'div',
    bind: 'title',
    text: 'Hello "{{name}}" ` ${literal} \\ {{missing}}',
    attrs: { classnames: [] },
    children: [{ tag: 'span', text: '{{count}}', attrs: { classnames: [] }, children: [] }],
  };
  const values = { title: '', name: '<Ada>', count: false };

  for (const jsx of [previewJsx('example', [node]), renderElementsToJsx('example', [node])]) {
    const source = jsx
      .replace(/^import .*;\n/gm, '')
      .replace('export default function', 'function');
    const result = await transformAsync(source, {
      babelrc: false,
      configFile: false,
      presets: [['@babel/preset-react', { runtime: 'classic' }]],
    });
    const Component = Function('React', 'defaultAttributes', `${result.code}\nreturn Example;`)(React, {});
    const render = (props) => renderToStaticMarkup(React.createElement(Component, props));
    assert.ok(render(values).includes('Hello &quot;&lt;Ada&gt;&quot; ` ${literal} \\ <span>false</span>'));
    assert.ok(render({ ...values, title: 'Welcome' }).includes('Welcome<span>false</span>'));
  }
});

test('element visibility validates rules and omits unmatched subtrees from HTML previews', () => {
  const child = {
    tag: 'span', text: 'Child', attrs: { classnames: [] }, children: [],
    visibility: { attr: 'count', notWhen: 0 },
  };
  const node = {
    tag: 'div', text: 'Parent', attrs: { classnames: [] }, children: [child],
    visibility: { attr: 'show', when: true },
  };
  const keys = ['show', 'count'];
  assert.equal(validateNode(node, 'root', keys), null);
  assert.equal(previewHtml([node], { show: false, count: 1 }), '');
  assert.equal(previewHtml([node], { show: null, count: 1 }), '');
  assert.equal(previewHtml([node], { show: true, count: 0 }), '<div>\n  Parent\n</div>');
  assert.equal(previewHtml([node], { show: true }), '<div>\n  Parent\n</div>');
  assert.match(previewHtml([node], { show: true, count: 1 }), /<span>Child<\/span>/);
  assert.match(renderNodeToHtml(node), /<span>Child<\/span>/);
  const falseCondition = { ...node, children: [], visibility: { attr: 'show', when: false } };
  assert.equal(previewHtml([falseCondition], { show: false }), '<div>Parent</div>');
  assert.equal(previewHtml([falseCondition], { show: 0 }), '');

  for (const visibility of [
    { attr: '', when: true },
    { attr: 'unknown', when: true },
    { attr: 'show' },
    { attr: 'show', when: NaN },
    { attr: 'show', when: true, extra: true },
    null,
  ]) {
    const invalid = { ...node, visibility };
    assert.match(validateNode(invalid, 'root', keys), /visibility/i);
    const [preview] = previewableElements([invalid], keys);
    assert.equal(preview.visibility, undefined);
    assert.match(previewHtml([preview], { count: 1 }), /Parent/);
  }
});

test('generated JSX evaluates root and nested element visibility', async () => {
  const { transformAsync } = await import('@babel/core');
  const React = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const node = {
    tag: 'div', text: '', attrs: { classnames: [] },
    visibility: { attr: 'show', when: true },
    children: [{
      tag: 'span', text: '{{label}}', attrs: { classnames: [] }, children: [],
      visibility: { attr: 'count', notWhen: 0 },
    }],
  };

  for (const nodes of [[node], [{ tag: 'hr', attrs: { classnames: [] }, children: [] }, node]]) {
    for (const jsx of [previewJsx('example', nodes), renderElementsToJsx('example', nodes)]) {
      const source = jsx.replace(/^import .*;\n/gm, '').replace('export default function', 'function');
      const result = await transformAsync(source, {
        babelrc: false,
        configFile: false,
        presets: [['@babel/preset-react', { runtime: 'classic' }]],
      });
      const Component = Function('React', 'defaultAttributes', `${result.code}\nreturn Example;`)(React, {});
      const render = (props) => renderToStaticMarkup(React.createElement(Component, props));
      assert.doesNotMatch(render({ show: false, count: 2, label: 'Visible' }), /<div|Visible/);
      assert.doesNotMatch(render({ show: true, count: 0, label: 'Visible' }), /<span|Visible/);
      assert.doesNotMatch(render({ show: true, count: null, label: 'Visible' }), /<span|Visible/);
      assert.match(render({ show: true, count: 2, label: 'Visible' }), /<span>Visible<\/span>/);
    }
  }
});

test('live preview requests the draft on iframe mount and renders its visibility and text', async () => {
  const { transformAsync } = await import('@babel/core');
  const React = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const source = fs.readFileSync(new URL('../.storybook/addons/element-builder/livePreviewDecorator.jsx', import.meta.url), 'utf8')
    .replace(/^import .*;\n/gm, '')
    .replace(/^export /gm, '');
  const result = await transformAsync(source, {
    babelrc: false,
    configFile: false,
    presets: [['@babel/preset-react', { runtime: 'classic' }]],
  });
  const handlers = new Map();
  const channel = {
    on(event, handler) {
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event).add(handler);
    },
    off(event, handler) { handlers.get(event)?.delete(handler); },
    emit(event, payload) { handlers.get(event)?.forEach((handler) => handler(payload)); },
  };
  const node = {
    tag: 'div', visibility: { attr: 'show', when: true },
    text: 'Hello {{name}}', attrs: { classnames: ['name-{{name}}'] }, children: [],
  };
  let state = null;
  let cleanup;
  const useState = () => [state, (value) => { state = typeof value === 'function' ? value(state) : value; }];
  const useEffect = (effect) => { if (!cleanup) cleanup = effect(); };
  channel.on('caweb/element-builder/preview-ready', ({ storyId }) => {
    channel.emit('caweb/element-builder/preview', {
      storyId, elements: [node], args: { show: true, name: 'Ada' },
    });
  });
  const decorator = Function(
    'React', 'addons', 'useEffect', 'useState', 'evaluateClassnames', 'matchesCondition', 'interpolateWithArgs', 'resolveLiveHtmlAttrs',
    `${result.code}\nreturn elementBuilderPreviewDecorator;`
  )(React, { getChannel: () => channel }, useEffect, useState, evaluateClassnames, matchesCondition, interpolateWithArgs, resolveLiveHtmlAttrs);
  const context = { id: 'example', args: {} };
  const render = () => renderToStaticMarkup(decorator(() => null, context));
  render();
  assert.equal(render(), '<div class="name-Ada">Hello Ada</div>');
  channel.emit('caweb/element-builder/preview', {
    storyId: 'example', elements: [node], args: { show: false, name: 'Ada' },
  });
  assert.equal(render(), '');
  const withChild = {
    ...node,
    children: [{ tag: 'a', text: 'New element', htmlAttrs: { href: '/{{name}}', 'aria-label': 'New {{name}}' }, children: [] }],
  };
  channel.emit('caweb/element-builder/preview', {
    storyId: 'example', ownerId: 'editing-builder', elements: [withChild], args: { show: true, name: 'Ada' },
  });
  assert.equal(render(), '<div class="name-Ada">Hello Ada<a href="/Ada" aria-label="New Ada">New element</a></div>');
  channel.emit('caweb/element-builder/preview-clear', { storyId: 'example', ownerId: 'other-builder' });
  assert.equal(render(), '<div class="name-Ada">Hello Ada<a href="/Ada" aria-label="New Ada">New element</a></div>');
  channel.emit('caweb/element-builder/preview-clear', { storyId: 'example', ownerId: 'editing-builder' });
  assert.equal(render(), '');
  cleanup();
});

test('live HTML attributes match JSX binding and boolean semantics', () => {
  const attrs = {
    tabindex: '0',
    disabled: '{{disabled}}',
    readonly: 'false',
    required: '',
    href: '/{{path}}',
    class: 'reserved',
    'bad name': 'invalid',
  };
  assert.deepEqual(resolveLiveHtmlAttrs(attrs, { disabled: false, path: 'example' }), {
    tabIndex: '0',
    disabled: false,
    readOnly: false,
    required: true,
    href: '/example',
  });
  assert.equal(resolveLiveHtmlAttrs(attrs, { disabled: true }).disabled, true);
});

test('element class rules use their selected attribute in previews and generated JSX', () => {
  const rules = [
    'card',
    { when: 'custom', class: 'card-default' },
    { notWhen: 'custom', template: 'card-{{value}}' },
  ];
  const node = { tag: 'div', classBind: 'layout', bind: 'title', attrs: { classnames: rules }, children: [] };
  for (const [layout, expected] of [['custom', 'card-default'], ['standout', 'card-standout']]) {
    const values = { layout, title: 'Heading' };
    assert.match(previewHtml([node], values), new RegExp(`class="card ${expected}"`));
    for (const jsx of [previewJsx('example', [node]), renderElementsToJsx('example', [node])]) {
      const expressions = jsx.split('className={[')[1].split('].filter(Boolean)')[0];
      const classes = Function('values', `return [${expressions}].filter(Boolean).join(' ');`)(values);
      assert.equal(classes, `card ${expected}`);
    }
  }
});

test('static element classes interpolate Controls without changing conditional or attribute classes', async () => {
  const { transformAsync } = await import('@babel/core');
  const React = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const node = {
    tag: 'div',
    attrs: { classnames: [
      'card',
      'style-{{layout}}-{{count}}-{{enabled}}',
      '{{missing}}',
      'literal-`-${expression}-\\-{{layout}}',
      { attr: 'layout', when: 'wide', class: 'condition-{{value}}-{{enabled}}' },
    ] },
    children: [],
  };
  const definitions = { attrs: { classnames: ['root-{{layout}}'] } };
  const values = { layout: 'wide', count: 0, enabled: false, missing: null };
  const expected = 'root-{{layout}} card style-wide-0-false literal-`-${expression}-\\-wide condition-wide-{{enabled}}';
  assert.equal(previewHtml([node], values, 0, definitions), `<div class="${expected}"></div>`);
  assert.match(renderNodeToHtml(node), /style-\{\{layout\}\}-\{\{count\}\}/);
  const escapedNode = { tag: 'div', attrs: { classnames: ['value-{{value}}', '{{absent}}'] }, children: [] };
  assert.equal(previewHtml([escapedNode], { value: '"&<>' }), '<div class="value-&quot;&amp;&lt;&gt;"></div>');

  const preview = previewJsx('example', [node], definitions, values);
  assert.match(preview, /"layout":"wide"/);
  assert.match(preview, /"count":0/);
  assert.match(preview, /"enabled":false/);
  for (const jsx of [preview, renderElementsToJsx('example', [node], definitions)]) {
    const source = jsx.replace(/^import .*;\n/gm, '').replace('export default function', 'function');
    const result = await transformAsync(source, {
      babelrc: false,
      configFile: false,
      presets: [['@babel/preset-react', { runtime: 'classic' }]],
    });
    const Component = Function('React', 'defaultAttributes', `${result.code}\nreturn Example;`)(React, {});
    assert.equal(renderToStaticMarkup(React.createElement(Component, values)), `<div class="${expected}"></div>`);
  }
});

test('element class rules can bind different attributes and preserve legacy bindings', () => {
  const nodes = [{
    tag: 'div',
    classBind: 'layout',
    attrs: { classnames: [
      'card',
      { when: 'custom', class: 'card-default' },
      { attr: 'visible', when: false, class: 'is-hidden' },
      { attr: 'count', when: 0, notWhen: 1, template: 'count-{{value}}' },
    ] },
    children: [],
  }];
  const keys = ['layout', 'visible', 'count'];
  assert.equal(validateNode(nodes[0], 'root', keys), null);
  const values = { layout: 'custom', visible: false, count: 0 };
  assert.match(previewHtml(nodes, values), /class="card card-default is-hidden count-0"/);
  for (const jsx of [previewJsx('example', nodes), renderElementsToJsx('example', nodes)]) {
    const expressions = jsx.split('className={[')[1].split('].filter(Boolean)')[0];
    assert.equal(
      Function('values', `return [${expressions}].filter(Boolean).join(' ');`)(values),
      'card card-default is-hidden count-0'
    );
  }
  assert.match(validateNode({ ...nodes[0], attrs: { classnames: [{ attr: 'missing', when: true, class: 'x' }] } }, 'root', keys), /Unknown/);
  assert.match(validateNode({ ...nodes[0], attrs: { classnames: [{ attr: 'count', when: NaN, class: 'x' }] } }, 'root', keys), /finite number/);
});

test('incomplete class entries are excluded from previews but remain invalid for saving', () => {
  const node = {
    tag: 'div',
    attrs: { classnames: ['card', '', { attr: 'layout', when: 'custom', class: '' }, { attr: 'layout', when: 'custom', class: 'valid' }] },
    children: [],
  };
  assert.match(validateNode(node, 'root', ['layout']), /classnames/);
  const [preview] = previewableElements([node], ['layout']);
  assert.equal(node.attrs.classnames.length, 4);
  assert.deepEqual(preview.attrs.classnames, ['card', { attr: 'layout', when: 'custom', class: 'valid' }]);
  assert.match(previewHtml([preview], { layout: 'custom' }), /class="card valid"/);
});

test('builder preserves mixed class rules when editing root and attribute definitions', async () => {
  const source = fs.readFileSync(new URL('../.storybook/addons/attribute-builder/formModel.js', import.meta.url), 'utf8');
  const config = fs.readFileSync(new URL('../.storybook/addons/attribute-builder/builder.json', import.meta.url), 'utf8');
  const moduleSource = source.replace("import builderConfig from './builder.json';", `const builderConfig = ${config};`);
  const model = await import(`data:text/javascript,${encodeURIComponent(moduleSource)}`);
  const rootForm = model.rootAttrsToForm(attributes.attrs, 'Card');
  assert.deepEqual(model.formToRootAttrs(rootForm), attributes.attrs);
  const definition = { label: 'Layout', type: 'string', attrs: attributes.layout.attrs };
  const form = model.attributeToForm('layout', definition, 'custom');
  assert.deepEqual(model.formToPayload(form).definition.attrs, definition.attrs);
  assert.throws(() => model.parseAttrsFields('[{"when":', '', ''), SyntaxError);
  assert.deepEqual(model.parseAttrsFields('[&>span]:block', '', ''), {
    classnames: '[&>span]:block',
  });
});

test('element builder HTML and JSX previews retain conditional root and layout classes', () => {
  const nodes = [{ tag: 'div', attrs: { classnames: [] }, children: [] }];
  const html = previewHtml(nodes, { layout: 'custom' }, 0, attributes);
  assert.match(html, /class="card custom-root card-default extra-custom"/);
  const preview = previewJsx('example', nodes, attributes);
  const generated = renderElementsToJsx('example', nodes, attributes);
  for (const jsx of [preview, generated]) {
    assert.match(jsx, /values\["layout"\] === "custom"/);
    assert.match(jsx, /"card-default"/);
    assert.match(jsx, /"extra-\{\{value\}\}"/);
  }
});

test('Divi JavaScript and PHP apply all matching rules', (t) => {
  const rules = [{ class: 'card' }, ...layoutRules.map((rule) => ({ ...rule, attr: 'layout.innerContent' }))];
  const js = buildModuleClassnamesJs(rules)
    .replace(/^import .*;\n/gm, '')
    .replace('export const moduleClassnames', 'const moduleClassnames');
  const run = Function('getAttrByMode', 'textOptionsClassnames', `${js}\nreturn moduleClassnames;`)(
    (value) => value?.desktop?.value,
    () => '',
  );
  const collected = [];
  run({ classnamesInstance: { add: (value) => value && collected.push(value) }, attrs: { layout: { innerContent: { desktop: { value: 'custom' } } } } });
  assert.deepEqual(collected, ['card', 'card-default', 'extra-custom']);

  if (spawnSync('php', ['-v']).error) {
    t.diagnostic('PHP is unavailable; PHP execution was skipped.');
    return;
  }
  const php = `$attrs = ['layout' => ['innerContent' => ['desktop' => ['value' => 'custom']]]];
    $classnames_instance = new class { public array $values = []; public function add($value, $unused) { $this->values[] = $value; } };
    ${buildPhpClassnameSnippets(rules)}
    echo json_encode($classnames_instance->values);`;
  assert.deepEqual(JSON.parse(execFileSync('php', ['-r', php], { encoding: 'utf8' })), collected);
});

test('Divi rules map boolean toggles and nested attribute values', (t) => {
  const rules = [
    { attr: 'button.innerContent', subPath: 'linkUrl', when: '/home', class: 'home-link' },
    { attr: 'visible.innerContent', asBoolean: true, when: false, template: 'visible-{{value}}' },
  ];
  const js = buildModuleClassnamesJs(rules)
    .replace(/^import .*;\n/gm, '')
    .replace('export const moduleClassnames', 'const moduleClassnames');
  const run = Function('getAttrByMode', 'textOptionsClassnames', `${js}\nreturn moduleClassnames;`)(
    (value) => value?.desktop?.value,
    () => '',
  );
  const collected = [];
  run({
    classnamesInstance: { add: (value) => value && collected.push(value) },
    attrs: {
      button: { innerContent: { desktop: { value: { linkUrl: '/home' } } } },
      visible: { innerContent: { desktop: { value: 'off' } } },
    },
  });
  assert.deepEqual(collected, ['home-link', 'visible-false']);
  if (spawnSync('php', ['-v']).error) {
    t.diagnostic('PHP is unavailable; PHP execution was skipped.');
    return;
  }
  const php = `$attrs = [
    'button' => ['innerContent' => ['desktop' => ['value' => ['linkUrl' => '/home']]]],
    'visible' => ['innerContent' => ['desktop' => ['value' => 'off']]],
  ];
  $classnames_instance = new class { public array $values = []; public function add($value, $unused) { $this->values[] = $value; } };
  ${buildPhpClassnameSnippets(rules)}
  echo json_encode($classnames_instance->values);`;
  assert.deepEqual(JSON.parse(execFileSync('php', ['-r', php], { encoding: 'utf8' })), collected);
});
