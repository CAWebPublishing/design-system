import React from 'react';
import defaultAttributes from './default-attributes.json';
import './styles.scss';

export const Branding = ({
  logoSrc = defaultAttributes.logoSrc,
  logoAlt = defaultAttributes.logoAlt,
  logoHref = defaultAttributes.logoHref,
  showSearch = defaultAttributes.showSearch,
  mobileTarget = '.mobile-controlled',
  mobileControlsId = 'mobile-controls',
}) => {
  return (
    <div className="branding border-bottom">
      <div className="container d-flex flex-row">
        <div className="header-organization-banner">
          <a href={logoHref}>
            <img src={logoSrc} alt={logoAlt} />
          </a>
        </div>
        {showSearch && (
          <div className="search-container">
            <form id="Search" action="/serp">
              <div className="input-group">
                <span className="visually-hidden" id="SearchInput">
                  Custom Google Search
                </span>
                <input
                  type="search"
                  name="q"
                  aria-labelledby="SearchInput"
                  placeholder="Search"
                  className="search-textfield form-control"
                />
                <button type="submit" className="search-button">
                  <span className="ca-gov-icon-search" aria-hidden="true"></span>
                  <span className="visually-hidden">Submit</span>
                </button>
              </div>
            </form>
          </div>
        )}
        <button
          type="button"
          className="mobile-control toggle-menu ca-gov-icon-menu fs-2"
          data-bs-toggle="collapse"
          data-bs-target={mobileTarget}
          aria-expanded="false"
          aria-controls={mobileControlsId}
          aria-label="Open the navigation menu"
        />
      </div>
    </div>
  );
};

export default Branding;
