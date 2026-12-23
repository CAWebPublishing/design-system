import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import test from 'node:test';
import { parseAsync } from '@babel/core';
import { STORY_ARGS_UPDATED, STORY_PREPARED } from 'storybook/internal/core-events';
import { previewHtml, previewJsx } from '../.storybook/addons/element-builder/treeModel.js';

async function loadStoryArgsObserver() {
  const source = fs.readFileSync(new URL('../.storybook/addons/element-builder/index.jsx', import.meta.url), 'utf8');
  const ast = await parseAsync(source, { babelrc: false, configFile: false, presets: ['@babel/preset-react'] });
  const declaration = ast.program.body.find((node) => node.type === 'FunctionDeclaration' && node.id.name === 'observeStoryArgs');
  assert.ok(declaration, 'Element Builder must subscribe to story args');
  return Function('STORY_ARGS_UPDATED', 'STORY_PREPARED', `return (${source.slice(declaration.start, declaration.end)});`)(STORY_ARGS_UPDATED, STORY_PREPARED);
}

test('Controls updates refresh previews for the current story and stop after cleanup', async () => {
  const observeStoryArgs = await loadStoryArgsObserver();
  const channel = new EventEmitter();
  let story = { id: 'first', type: 'story', args: { show: false, title: 'Initial' } };
  const api = { getCurrentStoryData: () => story };
  const node = {
    tag: 'div',
    visibility: { attr: 'show', when: true },
    text: '{{title}}',
    attrs: { classnames: ['title-{{title}}'] },
    children: [],
  };
  let currentArgs;
  const stop = observeStoryArgs(channel, api, story.id, (args) => { currentArgs = args; });
  assert.equal(previewHtml([node], currentArgs), '');

  channel.emit(STORY_ARGS_UPDATED, { storyId: 'other', args: { show: true, title: 'Wrong' } });
  assert.equal(previewHtml([node], currentArgs), '');

  channel.emit(STORY_ARGS_UPDATED, { storyId: 'first', args: { show: true, title: 'Updated' } });
  assert.equal(previewHtml([node], currentArgs), '<div class="title-Updated">Updated</div>');
  assert.match(previewJsx('example', [node], {}, currentArgs), /"title":"Updated"/);

  channel.emit(STORY_ARGS_UPDATED, { storyId: 'first', args: { show: true } });
  assert.equal(previewHtml([node], currentArgs), '<div class="title-"></div>');
  stop();
  channel.emit(STORY_ARGS_UPDATED, { storyId: 'first', args: { show: false } });
  assert.equal(currentArgs.show, true);

  story = { id: 'second', type: 'story', args: { show: false } };
  const stopSecond = observeStoryArgs(channel, api, story.id, (args) => { currentArgs = args; });
  assert.equal(previewHtml([node], currentArgs), '');
  channel.emit(STORY_ARGS_UPDATED, { storyId: 'first', args: { show: true } });
  assert.equal(currentArgs.show, false);
  stopSecond();
});

test('prepared story arguments initialize interpolation after the builder mounts', async () => {
  const observeStoryArgs = await loadStoryArgsObserver();
  const channel = new EventEmitter();
  const api = { getCurrentStoryData: () => ({ id: 'first', type: 'story' }) };
  const node = {
    tag: 'div',
    text: '{{title}}',
    attrs: { classnames: ['style-{{layout}}'] },
    children: [],
  };
  let currentArgs;
  const stop = observeStoryArgs(channel, api, 'first', (args) => { currentArgs = args; });
  assert.equal(previewHtml([node], currentArgs), '<div class="style-"></div>');

  channel.emit(STORY_PREPARED, { id: 'other', args: { title: 'Wrong', layout: 'wrong' } });
  assert.equal(previewHtml([node], currentArgs), '<div class="style-"></div>');
  channel.emit(STORY_PREPARED, { id: 'first', args: { title: 'Heading', layout: 'wide' } });
  assert.equal(previewHtml([node], currentArgs), '<div class="style-wide">Heading</div>');

  stop();
  channel.emit(STORY_PREPARED, { id: 'first', args: { title: 'Late', layout: 'late' } });
  assert.equal(currentArgs.title, 'Heading');
});

test('clean builder instances do not clear another instance’s unsaved preview', async () => {
  const source = fs.readFileSync(new URL('../.storybook/addons/element-builder/index.jsx', import.meta.url), 'utf8');
  const ast = await parseAsync(source, { babelrc: false, configFile: false, presets: ['@babel/preset-react'] });
  const getFunction = (name) => {
    const node = ast.program.body.find((item) => item.type === 'FunctionDeclaration' && item.id.name === name);
    assert.ok(node, `Missing ${name}`);
    return source.slice(node.start, node.end);
  };
  const events = {
    LIVE_PREVIEW_EVENT: 'preview',
    LIVE_PREVIEW_CLEAR_EVENT: 'clear',
    LIVE_PREVIEW_READY_EVENT: 'ready',
  };
  const livePreviewOwners = new Map();
  const observeLivePreview = Function(
    ...Object.keys(events), 'livePreviewOwners',
    `${getFunction('clearLivePreview')}\n${getFunction('observeLivePreview')}\nreturn observeLivePreview;`
  )(...Object.values(events), livePreviewOwners);
  const channel = new EventEmitter();
  const emitted = [];
  channel.on('preview', (payload) => emitted.push(['preview', payload]));
  channel.on('clear', (payload) => emitted.push(['clear', payload]));
  const editing = { id: 'editing', storyId: null };
  const clean = { id: 'clean', storyId: null };
  const root = { tag: 'div', children: [{ tag: 'span', text: 'New element', children: [] }] };
  const draft = { active: true, livePreview: true, isDirty: true, elements: [root], attributes: {}, args: {} };

  livePreviewOwners.set('story', editing.id);
  const stopEditing = observeLivePreview(channel, 'story', editing, draft);
  const stopClean = observeLivePreview(channel, 'story', clean, { ...draft, isDirty: false });
  channel.emit('ready', { storyId: 'story' });
  assert.deepEqual(emitted.map(([event]) => event), ['preview', 'preview']);
  assert.equal(emitted[0][1].elements[0].children[0].text, 'New element');
  assert.equal(emitted[1][1].ownerId, 'editing');

  livePreviewOwners.set('story', clean.id);
  stopClean();
  const stopOtherDraft = observeLivePreview(channel, 'story', clean, draft);
  channel.emit('ready', { storyId: 'story' });
  assert.deepEqual(emitted.slice(2).map(([, payload]) => payload.ownerId), ['clean', 'clean']);

  stopEditing();
  const stopDisabled = observeLivePreview(channel, 'story', editing, { ...draft, livePreview: false });
  assert.deepEqual(emitted[4], ['clear', { storyId: 'story', ownerId: 'editing' }]);
  assert.equal(livePreviewOwners.get('story'), 'clean');
  stopDisabled();
  stopOtherDraft();
});
