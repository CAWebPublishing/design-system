// .storybook/utils/buildArgTypes.js
const getAttributeEntries = (attributes = {}) =>
  Object.entries(attributes).filter(([key]) => key !== 'attrs');

const sortByPriority = (entries) =>
  [...entries].sort(
    ([, a], [, b]) =>
      (a?.priority ?? Number.MAX_SAFE_INTEGER) -
      (b?.priority ?? Number.MAX_SAFE_INTEGER)
  );

const buildCategoryPrefixMap = (attributes = {}) => {
  const minPriorityByCategory = new Map();

  getAttributeEntries(attributes).forEach(([, config]) => {
    if (!config?.category || typeof config.priority !== 'number' || config.priority <= 0) {
      return;
    }

    const current = minPriorityByCategory.get(config.category);
    if (current === undefined || config.priority < current) {
      minPriorityByCategory.set(config.category, config.priority);
    }
  });

  const prefixMap = new Map();
  minPriorityByCategory.forEach((priority, category) => {
    prefixMap.set(category, '\u200B'.repeat(priority));
  });

  return prefixMap;
};

export function applyPriorityOrder(rawArgTypes, rawArgs = {}) {
  const sortedEntries = sortByPriority(Object.entries(rawArgTypes));
  const argTypes = Object.fromEntries(sortedEntries);

  const args = {};
  for (const [key] of sortedEntries) {
    if (Object.prototype.hasOwnProperty.call(rawArgs, key)) {
      args[key] = rawArgs[key];
    }
  }
  for (const [key, value] of Object.entries(rawArgs)) {
    if (!Object.prototype.hasOwnProperty.call(args, key)) {
      args[key] = value;
    }
  }

  return { argTypes, args };
}

export const buildArgTypes = (attributes = {}, defaultAttributes = {}) => {
  const rawArgTypes = {};
  const categoryPrefixes = buildCategoryPrefixMap(attributes);

  sortByPriority(getAttributeEntries(attributes)).forEach(([key, config]) => {
    let resolvedIf = config.if;

    if (config.if && 'includes' in config.if) {
      const targetArg = config.if.arg;
      const targetValue = config.if.includes;
      const mirrorKey = `__${targetArg}_includes_${String(targetValue)}`;

      rawArgTypes[mirrorKey] = {
        priority: config.priority,
        control: false,
        table: { disable: true },
      };

      resolvedIf = { arg: mirrorKey, truthy: true };
    }

    const categoryPrefix = config.category
      ? categoryPrefixes.get(config.category) || ''
      : '';

    const entry = {
      name: config.label ?? config.name,
      description: config.description,
      ...(config.priority !== undefined && { priority: config.priority }),
      ...(config.validation && { validation: config.validation }),
      ...(resolvedIf && { if: resolvedIf }),
      table: {
        category: config.category
          ? `${categoryPrefix}${config.category}`
          : config.category,
        defaultValue: {
          summary:
            typeof defaultAttributes[key] === 'string'
              ? defaultAttributes[key]
              : JSON.stringify(defaultAttributes[key]),
        },
      },
    };

    if (config.control === false) {
      entry.control = false;
      if (config.options) {
        entry.options = config.options;
      }
    } else if (config.options) {
      entry.options = config.options;
      if (config.control && typeof config.control === 'object') {
        entry.control = {
          type: config.control.type || 'select',
          ...config.control,
          ...(config.labels && !config.control.labels && { labels: config.labels }),
        };
      } else {
        entry.control = {
          type: config.control || 'select',
          ...(config.labels && { labels: config.labels }),
        };
      }
    } else {
      if (config.type !== undefined) {
        entry.type = {
          name: config.type,
          required: config.required ?? false,
        };
      }

      if (config.control) {
        entry.control = config.control;
      } else if (config.type === 'array' || config.type === 'object') {
        entry.control = 'object';
      } else if (config.type === 'boolean') {
        entry.control = 'boolean';
      } else if (config.type === 'number') {
        entry.control = 'number';
      } else if (config.type === 'string') {
        entry.control = 'text';
      }
    }

    rawArgTypes[key] = entry;
  });

  return applyPriorityOrder(rawArgTypes).argTypes;
};

export const buildArgs = (attributes = {}, defaultAttributes = {}) => {
  const rawArgs = { ...defaultAttributes };
  const filteredAttributes = Object.fromEntries(getAttributeEntries(attributes));

  Object.values(filteredAttributes).forEach((config) => {
    if (config?.if && 'includes' in config.if) {
      const targetArg = config.if.arg;
      const targetValue = config.if.includes;
      const mirrorKey = `__${targetArg}_includes_${String(targetValue)}`;
      const arr = rawArgs[targetArg];

      rawArgs[mirrorKey] =
        Array.isArray(arr) &&
        arr.some((item) =>
          typeof item === 'string'
            ? item === targetValue
            : item && typeof item === 'object' && item.platform === targetValue
        );
    }
  });

  return applyPriorityOrder(filteredAttributes, rawArgs).args;
};

export default buildArgTypes;
