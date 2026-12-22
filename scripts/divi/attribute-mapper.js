// scripts/divi/attribute-mapper.js
import {
  isPlainObject,
  toTitleCase,
  toSnakeCase,
  resolveDiviType,
} from './utils.js';
import {
  normalizeExplicitGroup,
  getGroupName,
  getGroupPanel,
  resolveBaseGroupName,
} from './settings-builder.js';

export const FONT_DECORATION_FIELDS = [
  'headingLevel',
  'family',
  'weight',
  'weightFineTune',
  'variationSettings',
  'style',
  'capitalization',
  'color',
  'textAlign',
  'textWrap',
  'writingMode',
  'hyphens',
  'columnCount',
  'size',
  'lineHeight',
  'letterSpacing',
];

export const FONT_PROP_SUFFIXES = [
  'HeadingLevel',
  'FontFamily',
  'FontWeightFineTune',
  'FontWeight',
  'FontVariationSettings',
  'FontStyle',
  'FontCapitalization',
  'TextAlign',
  'TextWrap',
  'WritingMode',
  'Hyphens',
  'ColumnCount',
  'FontSize',
  'LineHeight',
  'LetterSpacing',
  'TextShadowStyle',
  'TextShadowGroup',
  'TextShadow',
  'TextEffectsFillType',
  'TextEffectsStrokeWidth',
  'TextEffectsGroup',
  'TextEffects',
  'Color',
];

export const SUFFIX_TO_FONT_PROP = {
  headinglevel: 'headingLevel',
  fontfamily: 'family',
  fontweight: 'weight',
  fontweightfinetune: 'weightFineTune',
  fontvariationsettings: 'variationSettings',
  fontstyle: 'style',
  fontcapitalization: 'capitalization',
  textalign: 'textAlign',
  textwrap: 'textWrap',
  writingmode: 'writingMode',
  hyphens: 'hyphens',
  columncount: 'columnCount',
  fontsize: 'size',
  lineheight: 'lineHeight',
  letterspacing: 'letterSpacing',
  textshadowstyle: 'textShadowStyle',
  textshadowgroup: 'textShadowGroup',
  textshadow: 'textShadowGroup',
  texteffectsfilltype: 'textEffectsFillType',
  texteffectsstrokewidth: 'textEffectsStrokeWidth',
  texteffectsgroup: 'textEffectsGroup',
  texteffects: 'textEffectsGroup',
  color: 'color',
};

const FONT_SUFFIX_REGEX = new RegExp(
  `^(.*?)_?(?:${FONT_PROP_SUFFIXES.join('|')})$`,
  'i'
);

const BG_COLOR_SUFFIX_REGEX = /^(.*?)_?(?:BackgroundColor|BgColor)$/i;

export function normalizeToggleValue(value) {
  if (value === true || value === 'on' || value === 'true') {
    return 'on';
  }
  if (value === false || value === 'off' || value === 'false' || value === '' || value === undefined || value === null) {
    return 'off';
  }
  return value;
}

// Extract base attribute name from "show" prefixed keys (e.g., "showImage" -> "image")
export function getShowBaseKey(key) {
  const match = key.match(/^show_?([A-Za-z0-9].*)$/i);
  if (!match) return null;
  const raw = match[1];
  return raw.charAt(0).toLowerCase() + raw.slice(1);
}

// Extract base attribute name from *LinkText, *Text, or *Url suffixed keys (case-insensitive)
export function getTextOrUrlTarget(key) {
  const match = key.match(/^(.+?)_?(LinkText|Text|Url)$/i);
  if (!match) return null;

  const prefix = match[1];
  const suffix = match[2].toLowerCase();
  if (!prefix) return null;

  let subName;
  let isSubProperty;
  if (suffix === 'linktext') {
    subName = 'text';
    isSubProperty = true;
  } else if (suffix === 'url') {
    subName = 'linkUrl';
    isSubProperty = true;
  } else {
    subName = 'text';
    isSubProperty = false;
  }

  return {
    baseKey: prefix.charAt(0).toLowerCase() + prefix.slice(1),
    subName,
    isSubProperty,
  };
}

// Extract base attribute name from *BgColor or *BackgroundColor keys (case-insensitive)
export function getBackgroundColorTarget(key) {
  const match = key.match(BG_COLOR_SUFFIX_REGEX);
  if (!match) return null;

  const prefix = match[1];
  if (!prefix) {
    return 'module';
  }

  return prefix.charAt(0).toLowerCase() + prefix.slice(1);
}

// Extract base attribute name and font sub-field from font-related keys
export function getHeadingFontTarget(key, allKeys = []) {
  if (getBackgroundColorTarget(key)) return null;

  const match = key.match(FONT_SUFFIX_REGEX);
  if (!match) return null;

  const prefix = match[1];
  const rawSuffix = key.slice(prefix.length).replace(/^_/, '').toLowerCase();
  const prop = SUFFIX_TO_FONT_PROP[rawSuffix];
  if (!prop) return null;

  if (prefix) {
    return {
      baseKey: prefix.charAt(0).toLowerCase() + prefix.slice(1),
      prop,
    };
  }

  const fallbackTarget = allKeys.find((k) => k === 'heading' || k === 'title') || 'heading';
  return {
    baseKey: fallbackTarget,
    prop,
  };
}

export function buildDefaultFontProps() {
  const fields = {};
  FONT_DECORATION_FIELDS.forEach((fieldName) => {
    fields[fieldName] = { render: false };
  });

  fields.textShadowGroup = {
    component: {
      props: {
        fields: {
          style: { render: false },
        },
      },
    },
  };

  fields.textEffectsGroup = {
    component: {
      props: {
        fields: {
          fillType: { render: false },
          strokeWidth: { render: false },
        },
      },
    },
  };

  return {
    fields,
  };
}

export const baseModuleAttribute = {
  type: 'object',
  selector: '{{selector}}',
  settings: {
    meta: {
      adminLabel: {},
    },
    advanced: {
      link: {},
      text: {},
      htmlAttributes: {},
    },
    decoration: {
      background: {},
      bodyFont: {},
      sizing: {},
      spacing: {},
      border: {},
      boxShadow: {},
      filters: {},
      transform: {},
      animation: {},
      overflow: {},
      disabledOn: {},
      transition: {},
      position: {},
      zIndex: {},
      scroll: {},
      sticky: {},
    },
  },
};

export const BASE_CONVERSION_OUTLINE = {
  advanced: {
    admin_label: 'module.meta.adminLabel',
    animation: 'module.decoration.animation',
    background: 'module.decoration.background',
    borders: {
      default: 'module.decoration.border',
    },
    box_shadow: {
      default: 'module.decoration.boxShadow',
    },
    disabled_on: 'module.decoration.disabledOn',
    filters: {
      default: 'module.decoration.filters',
    },
    fonts: {
      body: 'module.decoration.bodyFont',
    },
    link_options: 'module.advanced.link',
    margin_padding: 'module.decoration.spacing',
    max_width: 'module.decoration.sizing',
    overflow: 'module.decoration.overflow',
    position_fields: 'module.decoration.position',
    scroll: 'module.decoration.scroll',
    sticky: 'module.decoration.sticky',
    text: 'module.advanced.text',
    text_shadow: {
      default: 'module.advanced.text.textShadow',
    },
    transform: 'module.decoration.transform',
    transition: 'module.decoration.transition',
    z_index: 'module.decoration.zIndex',
  },
  css: {
    before: 'css.*.before',
    main_element: 'css.*.mainElement',
    after: 'css.*.after',
  },
};

const LEGACY_MODULE_TEXT_SHADOW_MAP = {
  module_text_shadow_style: 'module.advanced.text.textShadow.*.style',
  module_text_shadow_horizontal_length: 'module.advanced.text.textShadow.*.horizontal',
  module_text_shadow_vertical_length: 'module.advanced.text.textShadow.*.vertical',
  module_text_shadow_blur_strength: 'module.advanced.text.textShadow.*.blur',
  module_text_shadow_color: 'module.advanced.text.textShadow.*.color',
};

export function resolveD4AttributeConfig(mappedKey, meta = {}) {
  const defaultD4Key = toSnakeCase(mappedKey);
  const rawD4 = meta.divi?.d4;

  if (typeof rawD4 === 'string' && rawD4.trim()) {
    return {
      names: [rawD4.trim()],
      expand: null,
    };
  }

  if (Array.isArray(rawD4)) {
    const names = rawD4.map((item) => String(item).trim()).filter(Boolean);
    return {
      names: names.length > 0 ? names : [defaultD4Key],
      expand: null,
    };
  }

  if (isPlainObject(rawD4)) {
    const primary = typeof rawD4.name === 'string' && rawD4.name.trim()
      ? rawD4.name.trim()
      : defaultD4Key;
    const aliases = Array.isArray(rawD4.aliases)
      ? rawD4.aliases.map((item) => String(item).trim()).filter(Boolean)
      : [];
    const names = Array.from(new Set([primary, ...aliases]));
    const expand = typeof rawD4.expand === 'string' && rawD4.expand.trim()
      ? rawD4.expand.trim()
      : null;

    return {
      names,
      expand,
    };
  }

  return {
    names: [defaultD4Key],
    expand: null,
  };
}

export function buildConversionOutlineData(mappedEntries, attributes = {}) {
  const outline = structuredClone(BASE_CONVERSION_OUTLINE);
  const moduleMap = {};
  const valueExpansionFunctionMap = {};

  mappedEntries.forEach((mapped) => {
    const meta = attributes[mapped.key] || {};
    if (!mapped.conversionPath) return;

    const { names, expand } = resolveD4AttributeConfig(mapped.key, meta);

    names.forEach((d4Name) => {
      moduleMap[d4Name] = mapped.conversionPath;
      if (expand) {
        valueExpansionFunctionMap[d4Name] = expand;
      }
    });
  });

  Object.assign(moduleMap, LEGACY_MODULE_TEXT_SHADOW_MAP);

  if (Object.keys(moduleMap).length > 0) {
    outline.module = moduleMap;
  }

  if (Object.keys(valueExpansionFunctionMap).length > 0) {
    outline.valueExpansionFunctionMap = valueExpansionFunctionMap;
  }

  return outline;
}

export function formatConversionOutlineJson(outlineData) {
  return JSON.stringify(outlineData, null, 2).replace(
    /(\n)(\s*"module_text_shadow_style":)/,
    '\n$1$2'
  );
}

export function mapAttribute(key, meta, defaultAttributes, allKeys = [], attributes = {}, groupContext = {}) {
  const type = resolveDiviType(meta);
  const label = meta.name || key;
  const description = meta.description || '';
  const rawDefaultValue = defaultAttributes[key] ?? '';
  const defaultValue = type === 'toggle'
    ? normalizeToggleValue(rawDefaultValue)
    : rawDefaultValue;
  const groupName = getGroupName(key, type, meta, groupContext);
  const showBaseKey = getShowBaseKey(key);
  const bgColorTarget = getBackgroundColorTarget(key);
  const headingFontTarget = getHeadingFontTarget(key, allKeys);
  const textOrUrlTarget = getTextOrUrlTarget(key);

  const buildItem = (attrName, component, overrideGroupSlug = groupName, overrideLabel = label, subName = null) => ({
    groupSlug: overrideGroupSlug,
    attrName,
    ...(subName ? { subName } : {}),
    label: overrideLabel,
    ...(description ? { description } : {}),
    render: true,
    component,
  });

  // Controls suffixed with BgColor or BackgroundColor map to <baseKey>.decoration.background
  if (bgColorTarget) {
    const panel = getGroupPanel(groupName);
    const defaultEntry = defaultValue
      ? {
          decoration: {
            background: {
              desktop: {
                value: {
                  color: defaultValue,
                },
              },
            },
          },
        }
      : undefined;

    return {
      key,
      groupName,
      targetAttr: bgColorTarget,
      settingSection: 'decoration',
      settingKey: 'background',
      decorationField: 'color',
      panel,
      attrModeBase: `${bgColorTarget}?.decoration?.background`,
      attrSubPath: 'color',
      conversionPath: `${bgColorTarget}.decoration.background.*.color`,
      directSettingValue: {},
      defaultEntry,
      editProp: `        ${key}={val(attrs?.${bgColorTarget}?.decoration?.background)?.color ?? ${JSON.stringify(defaultValue)}}`,
      extractSegments: [bgColorTarget, 'decoration', 'background', 'desktop', 'value', 'color'],
      extractFallback: JSON.stringify(defaultValue),
    };
  }

  // Controls suffixed with Color, HeadingLevel, TextShadowGroup, TextEffectsGroup, or other font sub-fields map to <baseKey>.decoration.font
  if (headingFontTarget) {
    const { baseKey, prop } = headingFontTarget;
    const isLevel = prop === 'headingLevel';
    const fallback = defaultValue || (isLevel ? 'h2' : '');

    const props = buildDefaultFontProps();

    if (prop === 'textShadowGroup' || prop === 'textShadowStyle') {
      props.fields.textShadowGroup.component.props.fields.style.render = true;

      const defaultEntry = fallback
        ? {
            decoration: {
              font: {
                textShadow: {
                  desktop: {
                    value: prop === 'textShadowStyle' ? { style: fallback } : fallback,
                  },
                },
              },
            },
          }
        : undefined;

      const editProp = prop === 'textShadowStyle'
        ? `        ${key}={val(attrs?.${baseKey}?.decoration?.font?.textShadow)?.style ?? ${JSON.stringify(fallback)}}`
        : `        ${key}={val(attrs?.${baseKey}?.decoration?.font?.textShadow, ${JSON.stringify(fallback)})}`;

      const extractSegments = prop === 'textShadowStyle'
        ? [baseKey, 'decoration', 'font', 'textShadow', 'desktop', 'value', 'style']
        : [baseKey, 'decoration', 'font', 'textShadow', 'desktop', 'value'];

      const conversionPath = prop === 'textShadowStyle'
        ? `${baseKey}.decoration.font.textShadow.*.style`
        : `${baseKey}.decoration.font.textShadow.*`;

      return {
        key,
        groupName,
        targetAttr: baseKey,
        settingSection: 'decoration',
        settingKey: 'font',
        decorationField: 'textShadowGroup',
        panel: 'design',
        attrModeBase: `${baseKey}?.decoration?.font?.textShadow`,
        attrSubPath: prop === 'textShadowStyle' ? 'style' : null,
        conversionPath,
        directSettingValue: { component: { props } },
        defaultEntry,
        editProp,
        extractSegments,
        extractFallback: JSON.stringify(fallback),
      };
    }

    if (
      prop === 'textEffectsGroup' ||
      prop === 'textEffectsFillType' ||
      prop === 'textEffectsStrokeWidth'
    ) {
      if (prop === 'textEffectsGroup') {
        props.fields.textEffectsGroup.component.props.fields.fillType.render = true;
        props.fields.textEffectsGroup.component.props.fields.strokeWidth.render = true;
      } else if (prop === 'textEffectsFillType') {
        props.fields.textEffectsGroup.component.props.fields.fillType.render = true;
      } else if (prop === 'textEffectsStrokeWidth') {
        props.fields.textEffectsGroup.component.props.fields.strokeWidth.render = true;
      }

      const subField = prop === 'textEffectsFillType'
        ? 'fillType'
        : prop === 'textEffectsStrokeWidth'
        ? 'strokeWidth'
        : null;

      const defaultEntry = fallback
        ? {
            decoration: {
              font: {
                textEffects: {
                  desktop: {
                    value: subField ? { [subField]: fallback } : fallback,
                  },
                },
              },
            },
          }
        : undefined;

      const editProp = subField
        ? `        ${key}={val(attrs?.${baseKey}?.decoration?.font?.textEffects)?.${subField} ?? ${JSON.stringify(fallback)}}`
        : `        ${key}={val(attrs?.${baseKey}?.decoration?.font?.textEffects, ${JSON.stringify(fallback)})}`;

      const extractSegments = subField
        ? [baseKey, 'decoration', 'font', 'textEffects', 'desktop', 'value', subField]
        : [baseKey, 'decoration', 'font', 'textEffects', 'desktop', 'value'];

      const conversionPath = subField
        ? `${baseKey}.decoration.font.textEffects.*.${subField}`
        : `${baseKey}.decoration.font.textEffects.*`;

      return {
        key,
        groupName,
        targetAttr: baseKey,
        settingSection: 'decoration',
        settingKey: 'font',
        decorationField: 'textEffectsGroup',
        panel: 'design',
        attrModeBase: `${baseKey}?.decoration?.font?.textEffects`,
        attrSubPath: subField,
        conversionPath,
        directSettingValue: { component: { props } },
        defaultEntry,
        editProp,
        extractSegments,
        extractFallback: JSON.stringify(fallback),
      };
    }

    if (isLevel) {
      const levelList = Array.isArray(meta.options) && meta.options.length > 0
        ? meta.options
        : ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
      const labels = meta.control?.labels || {};
      const options = {};
      levelList.forEach((opt) => {
        const normalized = String(opt).toLowerCase();
        options[normalized] = {
          icon: `divi/${normalized}`,
          label: labels[opt] || normalized.toUpperCase(),
        };
      });

      props.fields.headingLevel = {
        render: true,
        component: {
          props: {
            options,
          },
        },
      };
    } else {
      props.fields[prop] = { render: true };
    }

    const defaultEntry = fallback
      ? {
          decoration: {
            font: {
              font: {
                desktop: {
                  value: {
                    [prop]: fallback,
                  },
                },
              },
            },
          },
        }
      : undefined;

    return {
      key,
      groupName,
      targetAttr: baseKey,
      settingSection: 'decoration',
      settingKey: 'font',
      decorationField: prop,
      panel: 'design',
      attrModeBase: `${baseKey}?.decoration?.font?.font`,
      attrSubPath: prop,
      conversionPath: `${baseKey}.decoration.font.font.*.${prop}`,
      directSettingValue: {
        component: {
          props,
        },
      },
      defaultEntry,
      editProp: `        ${key}={val(attrs?.${baseKey}?.decoration?.font?.font)?.${prop} ?? ${JSON.stringify(fallback)}}`,
      extractSegments: [baseKey, 'decoration', 'font', 'font', 'desktop', 'value', prop],
      extractFallback: JSON.stringify(fallback),
    };
  }

  // Controls suffixed with LinkText, Text, or Url map to <baseKey>.innerContent
  if (textOrUrlTarget) {
    const { baseKey, subName, isSubProperty } = textOrUrlTarget;
    const diviComponent = type === 'richtext' ? 'divi/richtext' : 'divi/text';
    const panel = getGroupPanel(groupName);

    if (!isSubProperty) {
      return {
        key,
        groupName,
        targetAttr: baseKey,
        settingSection: 'innerContent',
        settingKey: null,
        panel,
        attrModeBase: `${baseKey}?.innerContent`,
        attrSubPath: null,
        conversionPath: `${baseKey}.innerContent.*`,
        defaultEntry: {
          innerContent: {
            desktop: {
              value: defaultValue,
            },
          },
        },
        editProp: `        ${key}={val(attrs?.${baseKey}?.innerContent, ${JSON.stringify(defaultValue)})}`,
        extractSegments: [baseKey, 'innerContent', 'desktop', 'value'],
        extractFallback: JSON.stringify(defaultValue),
        item: buildItem(`${baseKey}.innerContent`, { name: diviComponent, type: 'field' }),
      };
    }

    return {
      key,
      groupName,
      targetAttr: baseKey,
      settingSection: 'innerContent',
      settingKey: subName,
      subName,
      panel,
      attrModeBase: `${baseKey}?.innerContent`,
      attrSubPath: subName,
      conversionPath: `${baseKey}.innerContent.*.${subName}`,
      defaultEntry: {
        innerContent: {
          desktop: {
            value: {
              [subName]: defaultValue,
            },
          },
        },
      },
      editProp: `        ${key}={val(attrs?.${baseKey}?.innerContent)?.${subName} ?? ${JSON.stringify(defaultValue)}}`,
      extractSegments: [baseKey, 'innerContent', 'desktop', 'value', subName],
      extractFallback: JSON.stringify(defaultValue),
      item: buildItem(
        `${baseKey}.innerContent`,
        { name: diviComponent, type: 'field' },
        groupName,
        label,
        subName
      ),
    };
  }

  // Controls prefixed with "show" map to <baseWord>.advanced.show and inherit the base key's groupName
  if (showBaseKey) {
    const isToggle = type === 'toggle' || type === 'inline-radio' || type === 'radio';
    const fallback = isToggle
      ? normalizeToggleValue(rawDefaultValue)
      : defaultValue || 'off';
    const explicit = normalizeExplicitGroup(meta.divi?.group);
    const baseGroupName = explicit || resolveBaseGroupName(showBaseKey, attributes, 'text', groupContext);
    const panel = getGroupPanel(baseGroupName);
    let component;

    if (isToggle) {
      component = { name: 'divi/toggle', type: 'field' };
    } else if (type === 'select') {
      const labels = meta.control?.labels || {};
      const options = {};
      (meta.options || []).forEach((opt) => {
        const rawLabel = labels[opt] || (opt ? toTitleCase(opt) : 'Default');
        options[opt] = {
          value: opt,
          label: toTitleCase(rawLabel),
        };
      });
      component = {
        name: 'divi/select',
        type: 'field',
        props: { options },
      };
    } else {
      component = { name: 'divi/text', type: 'field' };
    }

    return {
      key,
      groupName: baseGroupName,
      targetAttr: showBaseKey,
      settingSection: 'advanced',
      settingKey: 'show',
      panel,
      isShowToggle: isToggle,
      attrModeBase: `${showBaseKey}?.advanced?.show`,
      attrSubPath: null,
      conversionPath: `${showBaseKey}.advanced.show.*`,
      defaultEntry: { advanced: { show: { desktop: { value: fallback } } } },
      editProp: `        ${key}={val(attrs?.${showBaseKey}?.advanced?.show, ${JSON.stringify(fallback)})}`,
      extractSegments: [showBaseKey, 'advanced', 'show', 'desktop', 'value'],
      extractFallback: JSON.stringify(fallback),
      item: buildItem(`${showBaseKey}.advanced.show`, component, baseGroupName),
    };
  }

  if (type === 'toggle') {
    const fallback = normalizeToggleValue(rawDefaultValue);
    const panel = getGroupPanel(groupName);
    return {
      key,
      groupName,
      targetAttr: key,
      settingSection: 'innerContent',
      settingKey: null,
      panel,
      isShowToggle: true,
      attrModeBase: `${key}?.innerContent`,
      attrSubPath: null,
      conversionPath: `${key}.innerContent.*`,
      defaultEntry: { innerContent: { desktop: { value: fallback } } },
      editProp: `        ${key}={val(attrs?.${key}?.innerContent, ${JSON.stringify(fallback)})}`,
      extractSegments: [key, 'innerContent', 'desktop', 'value'],
      extractFallback: JSON.stringify(fallback),
      item: buildItem(`${key}.innerContent`, { name: 'divi/toggle', type: 'field' }),
    };
  }

  if (type === 'color') {
    const props = buildDefaultFontProps();
    props.fields.color = { render: true };

    return {
      key,
      groupName,
      targetAttr: key,
      settingSection: 'decoration',
      settingKey: 'font',
      decorationField: 'color',
      panel: 'design',
      attrModeBase: `${key}?.decoration?.font?.font`,
      attrSubPath: 'color',
      conversionPath: `${key}.decoration.font.font.*.color`,
      directSettingValue: {
        component: {
          props,
        },
      },
      defaultEntry: defaultValue
        ? {
            decoration: {
              font: {
                font: {
                  desktop: {
                    value: {
                      color: defaultValue,
                    },
                  },
                },
              },
            },
          }
        : undefined,
      editProp: `        ${key}={val(attrs?.${key}?.decoration?.font?.font)?.color ?? ${JSON.stringify(defaultValue)}}`,
      extractSegments: [key, 'decoration', 'font', 'font', 'desktop', 'value', 'color'],
      extractFallback: JSON.stringify(defaultValue),
    };
  }

  if (type === 'select' || type === 'radio' || type === 'inline-radio') {
    const labels = meta.control?.labels || {};
    const options = {};
    (meta.options || []).forEach((opt) => {
      const rawLabel = labels[opt] || (opt ? toTitleCase(opt) : 'Default');
      options[opt] = {
        value: opt,
        label: toTitleCase(rawLabel),
      };
    });
    const panel = getGroupPanel(groupName);

    return {
      key,
      groupName,
      targetAttr: key,
      settingSection: 'innerContent',
      settingKey: null,
      panel,
      attrModeBase: `${key}?.innerContent`,
      attrSubPath: null,
      conversionPath: `${key}.innerContent.*`,
      defaultEntry: { innerContent: { desktop: { value: defaultValue } } },
      editProp: `        ${key}={val(attrs?.${key}?.innerContent, ${JSON.stringify(defaultValue)})}`,
      extractSegments: [key, 'innerContent', 'desktop', 'value'],
      extractFallback: JSON.stringify(defaultValue),
      item: buildItem(`${key}.innerContent`, {
        name: 'divi/select',
        type: 'field',
        props: { options },
      }),
    };
  }

  if (type === 'upload') {
    const initialSrc = Array.isArray(defaultValue) ? (defaultValue[0] || '') : defaultValue;
    const panel = getGroupPanel(groupName);
    return {
      key,
      groupName,
      targetAttr: key,
      settingSection: 'innerContent',
      settingKey: null,
      subName: 'src',
      panel,
      attrModeBase: `${key}?.innerContent`,
      attrSubPath: 'src',
      conversionPath: `${key}.innerContent.*.src`,
      defaultEntry: initialSrc
        ? { innerContent: { desktop: { value: { src: initialSrc } } } }
        : undefined,
      editProp: `        ${key}={val(attrs?.${key}?.innerContent)?.src ?? ${JSON.stringify(initialSrc)}}`,
      extractSegments: [key, 'innerContent', 'desktop', 'value', 'src'],
      extractFallback: JSON.stringify(initialSrc),
      item: buildItem(
        `${key}.innerContent`,
        {
          name: 'divi/upload',
          type: 'field',
          props: {
            syncImageData: {
              src: true,
              id: true,
              alt: true,
              titleText: false,
            },
          },
        },
        groupName,
        label,
        'src'
      ),
    };
  }

  const diviComponent = type === 'richtext' ? 'divi/richtext' : 'divi/text';
  const panel = getGroupPanel(groupName);
  return {
    key,
    groupName,
    targetAttr: key,
    settingSection: 'innerContent',
    settingKey: null,
    panel,
    attrModeBase: `${key}?.innerContent`,
    attrSubPath: null,
    conversionPath: `${key}.innerContent.*`,
    defaultEntry: { innerContent: { desktop: { value: defaultValue } } },
    editProp: `        ${key}={val(attrs?.${key}?.innerContent, ${JSON.stringify(defaultValue)})}`,
    extractSegments: [key, 'innerContent', 'desktop', 'value'],
    extractFallback: JSON.stringify(defaultValue),
    item: buildItem(`${key}.innerContent`, { name: diviComponent, type: 'field' }),
  };
}
