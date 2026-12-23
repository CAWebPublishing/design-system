// .storybook/preview.js
import { addons, useArgs, useEffect, useState } from 'storybook/preview-api';

import header from '@src/semantics/header/header.html';
import footer from '@src/semantics/footer/footer.html';
import HtmlInclude from '@src/utils/HtmlInclude.jsx';
import { validateHref } from '@src/utils/validation.js';
import { elementBuilderPreviewDecorator } from './addons/element-builder/livePreviewDecorator.jsx';
import { scssBuilderPreviewDecorator } from './addons/scss-builder/livePreviewDecorator.jsx';
import { CONTROLS_PREVIEW_EVENT, CONTROLS_PREVIEW_READY_EVENT } from './addons/shared/events.js';

import '@src/styles/index.scss';
import '@src/scripts/index.js';

const argTypesByStoryId = new Map();

const matchesItem = (item, expected) =>
  typeof item === 'string'
    ? item === expected
    : Boolean(item && typeof item === 'object' && item.platform === expected);

const countLeadingZwsp = (str = '') => {
  const match = str.match(/^\u200B+/);
  return match ? match[0].length : Number.MAX_SAFE_INTEGER;
};

const getValidationErrors = (args = {}, argTypes = {}) => {
  const errors = {};

  Object.entries(argTypes).forEach(([key, meta]) => {
    const rule = meta?.validation;
    if (!meta?.name || meta?.table?.disable || !rule) {
      return;
    }

    const { itemField, ...hrefOptions } = rule;
    const value = args[key];

    if (itemField && Array.isArray(value)) {
      for (const item of value) {
        if (!item || typeof item !== 'object') {
          continue;
        }
        const res = validateHref(item[itemField] ?? '', hrefOptions);
        if (!res.valid) {
          errors[meta.name] = `"${item.label || 'Item'}": ${res.reason}`;
          break;
        }
      }
      return;
    }

    if (typeof value === 'string' || hrefOptions.required) {
      const res = validateHref(value ?? '', hrefOptions);
      if (!res.valid) {
        errors[meta.name] = res.reason;
      }
    }
  });

  return errors;
};

const syncIncludesDecorator = (Story) => {
  const [args, updateArgs] = useArgs();

  useEffect(() => {
    const updates = {};

    Object.keys(args).forEach((key) => {
      const match = key.match(/^__(.+)_includes_(.+)$/);
      if (!match) {
        return;
      }

      const [, sourceArg, expectedItem] = match;
      const arr = args[sourceArg];
      const hasItem =
        Array.isArray(arr) && arr.some((item) => matchesItem(item, expectedItem));

      if (Boolean(args[key]) !== hasItem) {
        updates[key] = hasItem;
      }
    });

    if (Object.keys(updates).length > 0) {
      updateArgs(updates);
    }
  }, [args, updateArgs]);

  return <Story />;
};

function observeControlsPreview(channel, storyId, onUpdate) {
  const handlePreview = (payload) => {
    if (payload?.storyId === storyId) onUpdate(payload.argTypes);
  };
  channel.on(CONTROLS_PREVIEW_EVENT, handlePreview);
  channel.emit(CONTROLS_PREVIEW_READY_EVENT, { storyId });
  return () => channel.off(CONTROLS_PREVIEW_EVENT, handlePreview);
}

const validationDecorator = (Story, context) => {
  const [args] = useArgs();
  const [draft, setDraft] = useState(null);

  useEffect(() => observeControlsPreview(addons.getChannel(), context.id, (argTypes) => {
    setDraft({ storyId: context.id, argTypes });
  }), [context.id]);

  useEffect(() => {
    const storyArgTypes = (draft?.storyId === context.id && draft.argTypes) ||
      argTypesByStoryId.get(context.id) || {};
    const errors = getValidationErrors(args, storyArgTypes);
    try {
      window.parent.__CAWEB_CONTROL_ERRORS__ = errors;
      window.parent.dispatchEvent(new CustomEvent('caweb:control-errors'));
    } catch {
      // Ignore cross-origin frame restrictions if embedded externally
    }
  }, [args, context.id, draft]);

  return <Story />;
};

export default {
  parameters: {
    layout: 'fullscreen',
    controls: {
      expanded: true,
      sort: 'none',
    },
    docs: {
      controls: {
        sort: 'none',
      },
    },
  },
  argTypesEnhancers: [
    (context) => {
      const entries = Object.entries(context.argTypes || {}).sort(
        ([, a], [, b]) => {
          const pa = a?.priority ?? countLeadingZwsp(a?.table?.category);
          const pb = b?.priority ?? countLeadingZwsp(b?.table?.category);

          if (pa !== pb) {
            return pa - pb;
          }

          return (a?.table?.category || '').localeCompare(
            b?.table?.category || ''
          );
        }
      );

      const sorted = Object.fromEntries(entries);
      if (context.id) {
        argTypesByStoryId.set(context.id, sorted);
      }

      return sorted;
    },
  ],
  decorators: [
    syncIncludesDecorator,
    validationDecorator,
    elementBuilderPreviewDecorator,
    scssBuilderPreviewDecorator,
    (Story, context) => {
      if (context.parameters?.noChrome) {
        return <Story />;
      }

      return (
        <>
        <HtmlInclude as="header" html={header} className="global-header" />
          <div id="page-container" className="page-container">
            <div id="et-main-area">
              <div id="main-content" className="main-content">
                <main className="main-primary">
                  <article>
                    <div className="entry-content">
                      <div className="container">
                        <div className="row">
                          <div className="col">
                            <Story />
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                </main>
              </div>
            </div>
          </div>
          <HtmlInclude as="footer" html={footer} className="global-footer" />
        </>
      );
    },
  ],
};
