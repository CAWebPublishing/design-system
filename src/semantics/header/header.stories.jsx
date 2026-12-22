import HeaderComponent from './header';
import utilityAttributes from './utility-header/attributes.json';
import utilityDefaults from './utility-header/default-attributes.json';
import brandingAttributes from './branding/attributes.json';
import brandingDefaults from './branding/default-attributes.json';
import navigationAttributes from './navigation/attributes.json';
import navigationDefaults from './navigation/default-attributes.json';
import buildArgTypes from '../../../.storybook/utils/buildArgTypes';

const allAttributes = {
  ...utilityAttributes,
  ...brandingAttributes,
  ...navigationAttributes,
};

const allDefaults = {
  ...utilityDefaults,
  ...brandingDefaults,
  ...navigationDefaults,
};

export default {
  title: 'Semantics/Header',
  component: HeaderComponent,
  parameters: {
    noChrome: true,
  },
  argTypes: buildArgTypes(allAttributes, allDefaults),
  args: allDefaults,
};

export const Header = (args) => <HeaderComponent {...args} />;

export const NoMenu = {
  args: {
    ...allDefaults,
    menu: 'singlelevel',
    items: [],
  },
  render: (args) => <HeaderComponent {...args} />,
};

export const SingleLevel = {
  args: {
    ...allDefaults,
    menu: 'singlelevel',
    items: [
      {
        label: 'CAWebPublishing',
        href: 'https://caweb.cdt.ca.gov/',
      },
      {
        label: 'CDT',
        href: 'https://cdt.ca.gov/',
      },
      {
        label: 'CA.gov',
        href: 'https://ca.gov/',
      },
    ],
  },
  render: (args) => <HeaderComponent {...args} />,
};

export const DropDown = {
  args: {
    ...allDefaults,
    menu: 'dropdown',
    items: [
      {
        label: 'CAWebPublishing',
        href: 'https://caweb.cdt.ca.gov/',
      },
      {
        label: 'CDT',
        href: 'https://cdt.ca.gov/',
        children: [
          {
            label: 'Sub Item 1',
            href: '#',
            description: 'Sub links can have descriptions',
          },
          {
            label: 'Sub Item 2',
            href: '#',
            description: 'Sub links can have descriptions',
          },
        ],
      },
      {
        label: 'CA.gov',
        href: 'https://ca.gov/',
      },
    ],
  },
  render: (args) => <HeaderComponent {...args} />,
};

export const MegaDropDown = {
  args: {
    ...allDefaults,
    menu: 'megadropdown',
  },
  render: (args) => <HeaderComponent {...args} />,
};
