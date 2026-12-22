import React from 'react';
import UtilityHeader from './utility-header/utility-header';
import Branding from './branding/branding';
import MobileControls from './mobile-controls/mobile-controls';
import Navigation from './navigation/navigation';
import './styles.scss';

export const Header = ({
  officialTag,
  caGovHref,
  caGovTitle,
  settingsLinks,
  logoSrc,
  logoAlt,
  logoHref,
  showSearch,
  menu,
  items,
}) => {
  return (
    <header className="global-header">
      <div id="skip-to-content">
        <a href="#main-content">Skip to Main Content</a>
      </div>
      <UtilityHeader
        officialTag={officialTag}
        caGovHref={caGovHref}
        caGovTitle={caGovTitle}
        settingsLinks={settingsLinks}
      />
      <Branding
        logoSrc={logoSrc}
        logoAlt={logoAlt}
        logoHref={logoHref}
        showSearch={showSearch}
      />
      <MobileControls />
      <Navigation menu={menu} items={items} />
    </header>
  );
};

export default Header;
