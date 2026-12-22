// src/semantics/footer/footer.stories.jsx
import FooterComponent from './footer';
import attributes from './attributes.json';
import defaultAttributes from './default-attributes.json';
import socialPlatforms from './social-platforms.json';
import buildArgTypes, { buildArgs } from '../../../.storybook/utils/buildArgTypes';

const platformDefaults = Object.entries(socialPlatforms).reduce((acc, [key, val]) => {
  acc[`${key}Href`] = val.href;
  if (key !== 'email') {
    acc[`${key}Target`] = '_blank';
  }
  return acc;
}, {});

const baseArgs = buildArgs(attributes, {
  ...defaultAttributes,
  ...platformDefaults,
});

const renderFooter = ({ footerLinks, socialMediaLinks = [], ...platformArgs }) => {
  const formattedSocialLinks = Array.isArray(socialMediaLinks)
    ? socialMediaLinks.map((entry) => {
        const key = typeof entry === 'string' ? entry : entry?.platform;
        return {
          platform: key,
          href: platformArgs[`${key}Href`] || socialPlatforms[key]?.href || '',
          ...(key !== 'email' && {
            target: platformArgs[`${key}Target`] ?? '_blank',
          }),
        };
      })
    : [];

  return (
    <FooterComponent
      footerLinks={footerLinks}
      socialMediaLinks={formattedSocialLinks}
    />
  );
};

export default {
  title: 'Semantics/Footer',
  component: FooterComponent,
  parameters: {
    noChrome: true,
  },
  argTypes: buildArgTypes(attributes, baseArgs),
  args: baseArgs,
  render: renderFooter,
};

export const Footer = {
  args: baseArgs,
  render: renderFooter,
};

export const WithLinksAndSocial = {
  args: buildArgs(attributes, {
    ...baseArgs,
    footerLinks: [
      { label: 'Conditions of Use', href: '/conditions-of-use' },
      { label: 'Privacy Policy', href: '/privacy-policy' },
      { label: 'Accessibility', href: '/accessibility' },
      { label: 'Sitemap', href: '/sitemap' },
    ],
    socialMediaLinks: ['email', 'facebook', 'github'],
    githubHref: 'https://github.com',
  }),
  render: renderFooter,
};

export const InvalidLinksTest = {
  args: buildArgs(attributes, {
    ...baseArgs,
    footerLinks: [
      { label: 'Conditions of Use', href: '/conditions-of-use' },
      { label: 'Privacy Policy', href: 'not a valid url' },
    ],
    socialMediaLinks: ['email', 'facebook', 'github'],
    githubHref: 'https://github.com',
    emailHref: 'invalid-email',
    facebookHref: 'https://google.com',
  }),
  render: renderFooter,
};
