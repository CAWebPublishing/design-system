import React from 'react';
import { addons, useEffect } from 'storybook/preview-api';
import { SCSS_PREVIEW_EVENT, SCSS_PREVIEW_CLEAR_EVENT, SCSS_PREVIEW_READY_EVENT } from '../shared/events.js';

export function scssBuilderPreviewDecorator(Story, context) {
  useEffect(() => {
    const channel = addons.getChannel();
    let style;
    const originals = new Map();
    let stylesheet;
    let owner;

    const restoreOriginals = () => {
      for (const [original, media] of originals) {
        if (media === null) original.removeAttribute('media');
        else original.setAttribute('media', media);
      }
      originals.clear();
    };
    const applyStyles = () => {
      if (!style) return;
      for (const original of document.querySelectorAll('style[data-caweb-main-styles], style[data-caweb-stylesheet]')) {
        if (!original.hasAttribute('data-caweb-main-styles') &&
            original.getAttribute('data-caweb-stylesheet') !== stylesheet) continue;
        if (!originals.has(original)) originals.set(original, original.getAttribute('media'));
        original.setAttribute('media', 'not all');
      }
      if (document.head.lastElementChild !== style) document.head.append(style);
    };
    const clear = (payload) => {
      if (payload?.storyId && payload.storyId !== context.id) return;
      if (payload?.ownerId && payload.ownerId !== owner) return;
      style?.remove();
      style = null;
      restoreOriginals();
      stylesheet = null;
      owner = null;
    };
    const show = (payload) => {
      if (payload?.storyId !== context.id || typeof payload.css !== 'string') return;
      if (typeof payload.stylesheet !== 'string' || !payload.stylesheet ||
          !document.querySelector('style[data-caweb-main-styles]')) {
        channel.emit(SCSS_PREVIEW_CLEAR_EVENT, {
          storyId: context.id,
          error: 'The SCSS preview target or main stylesheet was not found. Restart Storybook.',
        });
        return;
      }
      if (stylesheet !== payload.stylesheet) restoreOriginals();
      stylesheet = payload.stylesheet;
      if (!style) {
        style = document.createElement('style');
        style.setAttribute('data-caweb-scss-preview', '');
      }
      owner = payload.ownerId;
      style.textContent = payload.css;
      applyStyles();
    };
    const observer = new MutationObserver(applyStyles);
    observer.observe(document.head, { childList: true });
    channel.on(SCSS_PREVIEW_EVENT, show);
    channel.on(SCSS_PREVIEW_CLEAR_EVENT, clear);
    channel.emit(SCSS_PREVIEW_READY_EVENT, { storyId: context.id });
    return () => {
      observer.disconnect();
      channel.off(SCSS_PREVIEW_EVENT, show);
      channel.off(SCSS_PREVIEW_CLEAR_EVENT, clear);
      clear();
    };
  }, [context.id]);
  return <Story />;
}
