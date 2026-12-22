// Storybook dependencies
import { Subtitle, Description, Primary, Controls, Stories } from '@storybook/addon-docs/blocks';

// Component dependencies
import Card from './card.jsx';
import './styles.scss';
import attributes from './attributes.json';
import defaultAttributes from './default-attributes.json';
import readme from './README.md'; 

const defaultArgs = defaultAttributes;

const displayArgs = {
  showTitle: 'on',
  content: 'This is the card content.',
  showButton: 'on',
  buttonLinkText: 'Read More',
  buttonUrl: '#'
};

export default {
  title: 'Components/Card',
  component: Card,
  argTypes: attributes,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: readme,
      },
      // Omit <Title /> so README.md's own # heading acts as the page title
      page: () => (
        <>
          <Subtitle />
          <Description />
          <Primary />
          <Controls />
          <Stories />
        </>
      ),
    },
  },
};

export const Default = {
  args: {
    ...defaultArgs,
    ...displayArgs,
    title: 'Default Card'
  },
};

export const Overstated = {
  args: {
    ...defaultArgs,
    ...displayArgs,
    layout: 'overstated',
    title: 'Overstated Card'
  },
};

export const Understated = {
  args: {
    ...defaultArgs,
    ...displayArgs,
    layout: 'understated',
    title: 'Understated Card'
  },
};
export const Standout = {
  args: {
    ...defaultArgs,
    ...displayArgs,
    layout: 'standout',
    title: 'Standout Card'
  },
};
export const StandoutHighlight = {
  args: {
    ...defaultArgs,
    ...displayArgs,
    layout: 'standout highlight',
    title: 'Standout Highlight Card'
  },
};
