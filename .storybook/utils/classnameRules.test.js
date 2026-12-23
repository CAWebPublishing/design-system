import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import test from 'node:test';
import { collectClassnameExpressions, evaluateClassnames, validateClassnames } from './classnameRules.js';
import { renderElementsToJsx, renderNodeToHtml, validateNode } from './elementsApi.js';
import { getClassRuleOperator, setClassRuleOperator, previewableElements, previewHtml, previewJsx } from '../addons/element-builder/treeModel.js';
import { buildModuleClassnamesJs, buildPhpClassnameSnippets } from '../../scripts/divi/jsx-helpers.js';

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
  const source = fs.readFileSync(new URL('../addons/attribute-builder/formModel.js', import.meta.url), 'utf8');
  const config = fs.readFileSync(new URL('../addons/attribute-builder/builder.json', import.meta.url), 'utf8');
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
