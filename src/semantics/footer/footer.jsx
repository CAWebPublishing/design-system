import React, { useEffect } from 'react';
import defaultAttributes from './default-attributes.json';
import socialPlatforms from './social-platforms.json';
import initReturnTop from './controls/return-top.js';
import { validateHref } from '../../utils/validation.js';
import './styles.scss';

export const Footer = ({
  footerLinks = defaultAttributes.footerLinks,
  socialMediaLinks = defaultAttributes.socialMediaLinks,
}) => {
  useEffect(() => {
    initReturnTop();
  }, []);

  const validFooterLinks = Array.isArray(footerLinks)
    ? footerLinks
        .map((item, index) => {
          if (!item || typeof item !== 'object') {
            return null;
          }

          const rawHref = item.href || '';
          const validation = validateHref(rawHref, {
            type: 'any',
            allowRelative: true,
          });

          if (!validation.valid && process.env.NODE_ENV !== 'production') {
            console.warn(
              `[CAWeb Footer] Invalid footer link "${item.label || index}" href "${rawHref}": ${validation.reason}`
            );
          }

          return {
            ...item,
            href: validation.valid ? validation.href : '',
            isInvalid: !validation.valid,
          };
        })
        .filter(Boolean)
    : [];

  const hasFooterLinks = validFooterLinks.length > 0;

  const activeSocialLinks = Array.isArray(socialMediaLinks)
    ? socialMediaLinks
        .map((entry) => {
          if (!entry || typeof entry !== 'object') {
            return null;
          }

          const platform = socialPlatforms[entry.platform];
          if (!platform) {
            return null;
          }

          const isEmail = entry.platform === 'email';
          const rawHref = entry.href || platform.href || '';
          const validation = validateHref(rawHref, {
            type: isEmail ? 'email' : 'url',
            domain: platform.domain,
          });

          if (!validation.valid && process.env.NODE_ENV !== 'production') {
            console.warn(
              `[CAWeb Footer] Invalid ${platform.label} href "${rawHref}": ${validation.reason}`
            );
          }

          return {
            key: entry.platform,
            label: platform.label,
            domain: platform.domain,
            href: validation.valid ? validation.href : '',
            isInvalid: !validation.valid,
            target: isEmail ? undefined : 'target' in entry ? entry.target : '_blank',
          };
        })
        .filter(Boolean)
    : [];

  const hasSocialMediaLinks = activeSocialLinks.length > 0;
  const currentYear = new Date().getFullYear();

  return (
    <footer className="global-footer">
      <div className="container">
        <div className="d-flex">
          <ul className="footer-links nav">
            <li className="nav-item">
              <a
                href="https://ca.gov"
                title="CA.gov"
                target="_blank"
                rel="noopener noreferrer"
                className="nav-link ps-0"
              >
                <span className="ca-gov-logo-svg"></span>
              </a>
            </li>

            {!hasFooterLinks ? (
              <li className="nav-item">
                <a href="#" className="nav-link">
                  There Is No Navigation Menu Set
                </a>
              </li>
            ) : (
              validFooterLinks.map((item, index) => (
                <li
                  key={item.id || `${item.label}-${index}`}
                  className="nav-item"
                  title={item.title || undefined}
                >
                  <a
                    href={item.href}
                    target={item.target || undefined}
                    rel={
                      item.target === '_blank' ? 'noopener noreferrer' : item.rel || undefined
                    }
                    className="nav-link"
                    {...(item.isInvalid ? { 'data-invalid': 'true', 'aria-invalid': 'true' } : {})}
                  >
                    {item.label}
                  </a>
                </li>
              ))
            )}
          </ul>

          {hasSocialMediaLinks && (
            <ul className="social-share-links nav">
              {activeSocialLinks.map(({ key, label, href, target, isInvalid }) => (
                <li key={key} className="nav-item">
                  <a
                    href={href}
                    title={label}
                    target={target || undefined}
                    rel={target === '_blank' ? 'noopener noreferrer' : undefined}
                    className={`nav-link ca-gov-icon-${key}`}
                    {...(isInvalid ? { 'data-invalid': 'true', 'aria-invalid': 'true' } : {})}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="copyright">
        <div className="container">
          <div className="d-flex">
            <p className="me-auto mb-0">
              Copyright <span aria-hidden="true">&copy;</span> {currentYear} State of California
            </p>
          </div>
        </div>
      </div>

      <button type="button" className="return-top">
        Back to top
      </button>
    </footer>
  );
};

export default Footer;
