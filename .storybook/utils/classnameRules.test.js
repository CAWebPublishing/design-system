import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import test from 'node:test';
import { collectClassnameExpressions, evaluateClassnames, validateClassnames } from './classnameRules.js';
import { renderElementsToJsx } from './elementsApi.js';
import { previewHtml, previewJsx } from '../addons/element-builder/treeModel.js';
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
  assert.deepEqual(evaluateClassnames(layoutRules, {}, 'layout'), []);
  const expressions = collectClassnameExpressions(layoutRules, 'layout');
  const rendered = Function('values', `return [${expressions.join(',')}].filter(Boolean);`);
  assert.deepEqual(rendered({ layout: 'custom' }), ['card-default', 'extra-custom']);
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
