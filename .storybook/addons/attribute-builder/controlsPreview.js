import { applyPriorityOrder, buildArgTypes } from '../../utils/buildArgTypes.js';
import { CONTROLS_PREVIEW_EVENT } from '../shared/events.js';

const previews = new Map();
const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

export async function saveControlsStory(api, saveStory) {
  const story = api.getCurrentStoryData();
  if (story?.type !== 'story') throw new Error('Saving Controls requires the current story.');
  const clearedColors = Object.fromEntries(Object.entries(story.initialArgs || {}).filter(([key, value]) => {
    const control = story.argTypes?.[key]?.control;
    const type = typeof control === 'string' ? control : control?.type;
    return type === 'color' && typeof value === 'string' && value !== '' && story.args?.[key] === undefined;
  }).map(([key]) => [key, '']));
  if (Object.keys(clearedColors).length) {
    try {
      await api.updateStory(story.id, { args: { ...story.args, ...clearedColors } });
      api.updateStoryArgs(story, clearedColors);
    } catch (error) {
      console.error('Unable to persist cleared color controls:', error);
      throw error;
    }
  }
  return saveStory();
}

function normalizedArgType(key, argType, original = {}) {
  const preserved = { ...original };
  for (const field of ['name', 'description', 'priority', 'validation', 'if', 'type', 'control', 'options']) {
    delete preserved[field];
  }
  const control = typeof argType.control === 'string'
    ? { type: argType.control, disable: false }
    : argType.control && typeof argType.control === 'object' && !hasOwn(argType.control, 'disable')
      ? { ...argType.control, disable: false }
      : argType.control;
  return {
    ...preserved,
    ...argType,
    name: argType.name || key,
    ...(control !== undefined && { control }),
    table: { ...original.table, ...argType.table, category: argType.table?.category ?? '' },
  };
}

export function updateControlsPreview({
  api, storyId, owner, attributes, defaults, selectedKey, payload, previewDefault,
}) {
  const story = api.getCurrentStoryData();
  if (!story || story.type !== 'story' || story.id !== storyId || story.refId) {
    throw new Error('Controls preview requires the current local story.');
  }
  const { key, definition, defaultValue } = payload;
  if (!key || key === 'attrs' || (key !== selectedKey && hasOwn(attributes, key))) {
    throw new Error('Enter an attribute key that is not already in use.');
  }

  let preview = previews.get(storyId);
  const originalArgTypes = preview?.argTypes || story.argTypes || {};
  if (key !== selectedKey && !hasOwn(attributes, key) && hasOwn(originalArgTypes, key)) {
    throw new Error('That key is already used by another story control.');
  }
  if (!preview) {
    preview = {
      owner,
      argTypes: { ...story.argTypes },
      args: {},
      lastKey: null,
      lastDefault: null,
      lastOwner: null,
    };
    previews.set(storyId, preview);
  }
  const ownerChanged = preview.owner !== owner;
  preview.owner = owner;

  const draftAttributes = { ...attributes };
  if (selectedKey && selectedKey !== key) delete draftAttributes[selectedKey];
  draftAttributes[key] = definition;
  const draftDefaults = { ...defaults, [key]: defaultValue };
  const originalTypes = buildArgTypes(attributes, defaults);
  const draftTypes = buildArgTypes(draftAttributes, draftDefaults);
  const argTypes = { ...preview.argTypes };

  if (selectedKey && selectedKey !== key) delete argTypes[selectedKey];
  for (const [name, argType] of Object.entries(originalTypes)) {
    if (!hasOwn(attributes, name) && !hasOwn(draftTypes, name)) delete argTypes[name];
    if (name !== selectedKey && name !== key && hasOwn(attributes, name) && argTypes[name]) {
      const oldCategory = argType.table?.category;
      const nextCategory = draftTypes[name]?.table?.category;
      if (argTypes[name].table?.category === oldCategory && oldCategory !== nextCategory) {
        argTypes[name] = { ...argTypes[name], table: { ...argTypes[name].table, category: nextCategory ?? '' } };
      }
    }
  }
  for (const [name, argType] of Object.entries(draftTypes)) {
    if (name === key || !hasOwn(draftAttributes, name)) {
      argTypes[name] = normalizedArgType(name, argType, preview.argTypes[name]);
    }
  }

  const args = story.args || {};
  const updates = {};
  if (ownerChanged) {
    for (const [name, saved] of Object.entries(preview.args)) {
      updates[name] = saved.present ? saved.value : undefined;
    }
    preview.args = {};
  }
  const remember = (name) => {
    if (!hasOwn(preview.args, name)) {
      const value = hasOwn(updates, name) ? updates[name] : args[name];
      preview.args[name] = {
        present: hasOwn(updates, name) ? value !== undefined : hasOwn(args, name),
        value,
      };
    }
  };
  if (preview.lastKey && preview.lastKey !== key && preview.lastKey !== selectedKey && hasOwn(preview.args, preview.lastKey)) {
    const saved = preview.args[preview.lastKey];
    updates[preview.lastKey] = saved.present ? saved.value : undefined;
  }
  const signature = JSON.stringify(defaultValue);
  if ((previewDefault || key !== selectedKey) &&
      (preview.lastKey !== key || preview.lastDefault !== signature || preview.lastOwner !== owner)) {
    remember(key);
    updates[key] = defaultValue;
  }
  for (const [name] of Object.entries(draftTypes)) {
    if (!hasOwn(draftAttributes, name)) {
      const match = name.match(/^__(.+)_includes_(.+)$/);
      if (!match) continue;
      const value = hasOwn(updates, match[1]) ? updates[match[1]] : args[match[1]];
      const included = Array.isArray(value) && value.some((item) =>
        typeof item === 'string' ? item === match[2] : item?.platform === match[2]);
      if (args[name] !== included) {
        remember(name);
        updates[name] = included;
      }
    }
  }
  preview.lastKey = key;
  preview.lastDefault = signature;
  preview.lastOwner = owner;

  preview.currentArgTypes = applyPriorityOrder(argTypes).argTypes;
  const result = api.updateStory(storyId, { argTypes: preview.currentArgTypes });
  sendControlsPreview(api, storyId, owner);
  if (Object.keys(updates).length) api.updateStoryArgs(story, updates);
  return result;
}

export function clearControlsPreview(api, storyId, owner, { keepChanges = false } = {}) {
  const preview = previews.get(storyId);
  if (!preview || preview.owner !== owner) return;
  previews.delete(storyId);
  if (keepChanges) {
    api.emit(CONTROLS_PREVIEW_EVENT, { storyId, argTypes: null });
    return;
  }

  const result = api.updateStory(storyId, { argTypes: preview.argTypes });
  api.emit(CONTROLS_PREVIEW_EVENT, { storyId, argTypes: null });
  const story = api.getData?.(storyId) || api.getCurrentStoryData();
  if (story?.id === storyId && story.type === 'story') {
    const updates = Object.fromEntries(Object.entries(preview.args).map(([name, saved]) =>
      [name, saved.present ? saved.value : undefined]));
    if (Object.keys(updates).length) api.updateStoryArgs(story, updates);
  }
  return result;
}

export function sendControlsPreview(api, storyId, owner) {
  const preview = previews.get(storyId);
  if (preview?.owner !== owner || !preview.currentArgTypes) return;
  const argTypes = Object.fromEntries(Object.entries(preview.currentArgTypes)
    .filter(([, argType]) => argType?.validation)
    .map(([key, argType]) => [key, {
      name: argType.name,
      validation: argType.validation,
      table: { disable: argType.table?.disable },
    }]));
  api.emit(CONTROLS_PREVIEW_EVENT, { storyId, argTypes });
}

export function refreshControlsPreview(storyId, owner, argTypes) {
  const preview = previews.get(storyId);
  if (preview?.owner === owner && argTypes && typeof argTypes === 'object') {
    preview.argTypes = { ...argTypes };
    return true;
  }
  return false;
}
