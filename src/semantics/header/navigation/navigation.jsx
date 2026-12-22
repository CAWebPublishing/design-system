import React from 'react';
import defaultAttributes from './default-attributes.json';
import './styles.scss';

export const Navigation = ({
  menu = defaultAttributes.menu,
  items = defaultAttributes.items,
}) => {
  const hasItems = Array.isArray(items) && items.length > 0;
  const isSingleLevel = menu === 'singlelevel';
  const isMega = menu === 'megadropdown';

  const renderDropdownLink = (subItem, subIndex) => (
    <a
      key={subItem.id || `${subItem.label}-${subIndex}`}
      href={subItem.href || '#'}
      title={subItem.title || undefined}
      target={subItem.target || undefined}
      rel={subItem.target === '_blank' ? 'noopener noreferrer' : subItem.rel || undefined}
      className={['dropdown-item', 'nav-link', subItem.active && 'active']
        .filter(Boolean)
        .join(' ')}
    >
      <span>{subItem.label}</span>
      {subItem.description && (
        <div className="link-description">{subItem.description}</div>
      )}
    </a>
  );

  return (
    <div className="navigation border-bottom">
      <div className="container">
        <ul className="nav">
          {!hasItems ? (
            <li className="nav-item">
              <a href="#" className="nav-link">
                <span className="ca-gov-icon-warning-triangle" aria-hidden="true"></span>
                <strong>There is no Navigation Menu set</strong>
              </a>
            </li>
          ) : (
            items.map((item, index) => {
              if (!item || typeof item !== 'object') {
                return null;
              }

              const hasDropdown =
                !isSingleLevel && Array.isArray(item.children) && item.children.length > 0;
              const itemClasses = [
                'nav-item',
                hasDropdown && 'dropdown',
                hasDropdown && isMega && 'megadropdown',
              ]
                .filter(Boolean)
                .join(' ');

              const validChildren = hasDropdown
                ? item.children.filter((subItem) => subItem && typeof subItem === 'object')
                : [];

              return (
                <li
                  key={item.id || `${item.label}-${index}`}
                  className={itemClasses}
                  title={item.title || undefined}
                >
                  <a
                    href={item.href || '#'}
                    target={item.target || undefined}
                    rel={item.target === '_blank' ? 'noopener noreferrer' : item.rel || undefined}
                    tabIndex={!isSingleLevel ? -1 : undefined}
                    className={[
                      'nav-link',
                      item.active && 'active',
                      hasDropdown && 'dropdown-toggle',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-current={item.active ? 'page' : undefined}
                    data-bs-toggle={hasDropdown ? 'dropdown' : undefined}
                    data-bs-popper-config={
                      hasDropdown
                        ? JSON.stringify({ placement: 'bottom-start', strategy: 'fixed' })
                        : undefined
                    }
                    aria-expanded={hasDropdown ? 'false' : undefined}
                  >
                    {item.label}
                  </a>

                  {hasDropdown &&
                    (isMega ? (
                      <div className="dropdown-menu">
                        <div className="submenu d-flex flex-wrap">
                          {validChildren.map((subItem, subIndex) =>
                            renderDropdownLink(subItem, subIndex)
                          )}
                        </div>
                      </div>
                    ) : (
                      <ul className="dropdown-menu">
                        {validChildren.map((subItem, subIndex) => (
                          <li
                            key={subItem.id || `${subItem.label}-${subIndex}`}
                            title={subItem.title || undefined}
                          >
                            {renderDropdownLink(subItem, subIndex)}
                          </li>
                        ))}
                      </ul>
                    ))}
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
};

export default Navigation;
