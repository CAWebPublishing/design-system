import React from 'react';
import defaultAttributes from './default-attributes.json';
import './styles.scss';

export const UtilityHeader = ({
  officialTag = defaultAttributes.officialTag,
  caGovHref = defaultAttributes.caGovHref,
  caGovTitle = defaultAttributes.caGovTitle,
  settingsLinks = defaultAttributes.settingsLinks,
}) => {
  const renderSettingsLinks = () => {
    if (!settingsLinks) {
      return null;
    }

    if (Array.isArray(settingsLinks)) {
      return settingsLinks.map((item, index) => {
        const key = item.id || item.href || `${item.label}-${index}`;

        if (item.onClick && !item.href) {
          return (
            <button
              key={key}
              type="button"
              className="btn btn-link"
              onClick={item.onClick}
            >
              {item.label}
            </button>
          );
        }

        return (
          <a
            key={key}
            href={item.href || '#'}
            target={item.external ? '_blank' : item.target}
            rel={item.external ? 'noopener noreferrer' : item.rel}
            onClick={item.onClick}
          >
            {item.label}
            {item.external && (
              <>
                <span className="ca-gov-icon-external-link" aria-hidden="true" />
                <span className="visually-hidden"> (opens in a new tab)</span>
              </>
            )}
          </a>
        );
      });
    }

    return settingsLinks;
  };

  return (
    <div className="utility-header">
      <div className="container d-flex flex-row">
        <div className="social-media-links">
          <div className="header-cagov-logo">
            <a href={caGovHref} title={caGovTitle}>
              <span className="visually-hidden">CA.gov</span>
              <span className="ca-gov-logo-svg"></span>
            </a>
          </div>
          {officialTag && <p className="official-tag">{officialTag}</p>}
        </div>
        <div className="settings-links">{renderSettingsLinks()}</div>
      </div>
    </div>
  );
};

export default UtilityHeader;
