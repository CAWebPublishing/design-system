// .storybook/addons/element-builder/livePreviewDecorator.jsx
import React from 'react';
import { addons, useEffect, useState } from 'storybook/preview-api';
import { evaluateClassnames, matchesCondition } from '../../utils/classnameRules.js';
import { interpolateWithArgs, resolveLiveHtmlAttrs } from './treeModel.js';

export const LIVE_PREVIEW_EVENT = 'caweb/element-builder/preview';
export const LIVE_PREVIEW_CLEAR_EVENT = 'caweb/element-builder/preview-clear';
export const LIVE_PREVIEW_READY_EVENT = 'caweb/element-builder/preview-ready';

const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

const VALID_TAG_RE = /^[a-z][a-z0-9-]*$/;

function resolveTagName(fallbackTag, dynamicValue) {
  const fallback = String(fallbackTag || 'div').trim().toLowerCase();
  const candidate =
    typeof dynamicValue === 'string' ? dynamicValue.trim().toLowerCase() : '';
  if (!candidate || !VALID_TAG_RE.test(candidate) || VOID_TAGS.has(candidate)) {
    return fallback;
  }
  return candidate;
}

function renderLiveNode(node, attributes = {}, values = {}, key = 'root', isRoot = false) {
  if (node.visibility && !matchesCondition(node.visibility, values)) return null;
  const tagBindKey =
    typeof node.tagBind === 'string' && node.tagBind.trim()
      ? node.tagBind.trim()
      : '';
  const tag = resolveTagName(
    node.tag,
    tagBindKey ? values[tagBindKey] : undefined
  );
  const attrs = node.attrs || {};
  const bindKey = typeof node.bind === 'string' && node.bind.trim() ? node.bind.trim() : '';
  const boundDef = bindKey && attributes[bindKey] ? attributes[bindKey] : null;
  const rootAttrs =
    isRoot && attributes.attrs && typeof attributes.attrs === 'object'
      ? attributes.attrs
      : null;

  const classes = [
    ...evaluateClassnames(rootAttrs?.classnames, values),
    ...evaluateClassnames(attrs.classnames, values, node.classBind?.trim() || bindKey || null, { interpolateStatic: true }),
    ...evaluateClassnames(boundDef?.attrs?.classnames, values, bindKey || null),
  ];

  if (isRoot) {
    for (const [attrKey, def] of Object.entries(attributes)) {
      if (attrKey === 'attrs' || attrKey === bindKey) continue;
      if (def?.attrs?.classnames) {
        classes.push(...evaluateClassnames(def.attrs.classnames, values, attrKey));
      }
    }
    if (values.className) {
      classes.push(values.className);
    }
  }

  const props = { key, ...resolveLiveHtmlAttrs(node.htmlAttrs, values) };
  const className = classes.filter(Boolean).join(' ');
  if (className) {
    props.className = className;
  }

  const resolvedId = attrs.id || boundDef?.attrs?.id || rootAttrs?.id || '';
  if (resolvedId) {
    props.id = resolvedId;
  }

  const mergedStyle = {
    ...(rootAttrs?.style || {}),
    ...(boundDef?.attrs?.style || {}),
    ...(attrs.style || {}),
  };
  if (Object.keys(mergedStyle).length > 0) {
    props.style = mergedStyle;
  }

  if (VOID_TAGS.has(tag)) {
    return React.createElement(tag, props);
  }

  const children = Array.isArray(node.children) ? node.children : [];
  const text = interpolateWithArgs(typeof node.text === 'string' ? node.text : '', values);
  const inner = [];

  if (bindKey) {
    inner.push(values[bindKey] || text);
  } else if (text) {
    inner.push(text);
  }

  children.forEach((child, idx) => {
    inner.push(
      renderLiveNode(child, attributes, values, child.id || `${key}-${idx}`, false)
    );
  });

  return React.createElement(tag, props, ...inner);
}

export function elementBuilderPreviewDecorator(Story, context) {
  const [draft, setDraft] = useState(null);

  useEffect(() => {
    const channel = addons.getChannel();

    const handlePreview = (payload) => {
      if (!payload || payload.storyId !== context.id) return;
      setDraft(payload);
    };

    const handleClear = (payload) => {
      if (payload?.storyId && payload.storyId !== context.id) return;
      // A second mounted builder must not clear another builder's draft.
      setDraft((current) => !payload?.ownerId || current?.ownerId === payload.ownerId ? null : current);
    };

    channel.on(LIVE_PREVIEW_EVENT, handlePreview);
    channel.on(LIVE_PREVIEW_CLEAR_EVENT, handleClear);
    // Request the current draft after an iframe reload, which can miss earlier events.
    channel.emit(LIVE_PREVIEW_READY_EVENT, { storyId: context.id });

    return () => {
      channel.off(LIVE_PREVIEW_EVENT, handlePreview);
      channel.off(LIVE_PREVIEW_CLEAR_EVENT, handleClear);
    };
  }, [context.id]);

  if (!draft || !Array.isArray(draft.elements) || draft.elements.length === 0) {
    return <Story />;
  }

  const mergedValues = {
    ...(context.args || {}),
    ...(draft.args || {}),
  };

  return (
    <>
      {draft.elements.map((node, idx) =>
        renderLiveNode(
          node,
          draft.attributes || {},
          mergedValues,
          node.id || `live-${idx}`,
          idx === 0
        )
      )}
    </>
  );
}
