import React, { useMemo, useState } from 'react';
import selection from './selection.json';

const prefix = selection?.preferences?.fontPref?.prefix || 'ca-gov-icon-';

const allIcons = (selection?.icons || []).map((entry) => {
  const name = entry?.properties?.name || '';
  const code = entry?.properties?.code;
  const tags = entry?.icon?.tags || [];
  return {
    name,
    className: `${prefix}${name}`,
    hex: typeof code === 'number' ? `\\${code.toString(16)}` : '',
    tags,
  };
});

const IconGallery = ({ search = '', iconSize = 32, iconColor = '' }) => {
  const [query, setQuery] = useState(search);
  const [copiedClass, setCopiedClass] = useState('');

  const activeQuery = (search || query).trim().toLowerCase();

  const filteredIcons = useMemo(() => {
    if (!activeQuery) {
      return allIcons;
    }

    return allIcons.filter(
      (icon) =>
        icon.name.toLowerCase().includes(activeQuery) ||
        icon.className.toLowerCase().includes(activeQuery) ||
        icon.hex.toLowerCase().includes(activeQuery) ||
        icon.tags.some((tag) => tag.toLowerCase().includes(activeQuery))
    );
  }, [activeQuery]);

  const handleCopy = async (className) => {
    try {
      await navigator.clipboard.writeText(className);
      setCopiedClass(className);
      setTimeout(() => setCopiedClass(''), 1500);
    } catch {
      setCopiedClass(className);
      setTimeout(() => setCopiedClass(''), 1500);
    }
  };

  return (
    <div className="py-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <div>
          <h2 className="h4 mb-1">CAWeb Icon Library</h2>
          <p className="text-muted mb-0">
            Showing {filteredIcons.length} of {allIcons.length} icons — click any tile to copy its CSS class
          </p>
        </div>

        <div style={{ minWidth: '280px' }}>
          <input
            type="search"
            className="form-control"
            placeholder="Search icons by name, tag, or hex..."
            value={search || query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search icons"
          />
        </div>
      </div>

      {filteredIcons.length === 0 ? (
        <div className="alert alert-info" role="status">
          No icons matched <strong>"{activeQuery}"</strong>.
        </div>
      ) : (
        <div className="row row-cols-2 row-cols-sm-3 row-cols-md-4 row-cols-lg-6 g-3">
          {filteredIcons.map((icon) => {
            const isCopied = copiedClass === icon.className;

            return (
              <div key={`${icon.name}-${icon.hex}`} className="col">
                <button
                  type="button"
                  onClick={() => handleCopy(icon.className)}
                  title={`Copy "${icon.className}"`}
                  className="w-100 h-100 p-3 border rounded bg-white text-center d-flex flex-column align-items-center justify-content-between"
                  style={{ cursor: 'pointer' }}
                >
                  <span
                    className={icon.className}
                    aria-hidden="true"
                    style={{
                      fontSize: `${iconSize}px`,
                      color: iconColor || 'inherit',
                      lineHeight: 1.2,
                    }}
                  />
                  <span className="small fw-semibold text-break mt-2">
                    {isCopied ? 'Copied!' : icon.className}
                  </span>
                  <span className="text-muted" style={{ fontSize: '0.75rem' }}>
                    {icon.hex}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default {
  title: 'Typography/Icon Library',
  component: IconGallery,
  argTypes: {
    search: {
      name: 'Search Filter',
      description: 'Filter icons by name, tag, or hex code',
      control: 'text',
    },
    iconSize: {
      name: 'Icon Size (px)',
      description: 'Preview font size in pixels',
      control: { type: 'range', min: 16, max: 64, step: 4 },
    },
    iconColor: {
      name: 'Icon Color',
      description: 'Preview icon color',
      control: 'color',
    },
  },
  args: {
    search: '',
    iconSize: 32,
    iconColor: '',
  },
};

export const AllIcons = (args) => <IconGallery {...args} />;
