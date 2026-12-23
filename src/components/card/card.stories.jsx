import Card from './card';
import attributes from './attributes.json';
import defaultAttributes from './default-attributes.json';
import {
  applyPriorityOrder,
  buildArgTypes,
  buildArgs,
} from '../../../.storybook/utils/buildArgTypes';

const { argTypes, args } = applyPriorityOrder(
  buildArgTypes(attributes, defaultAttributes),
  buildArgs(attributes, defaultAttributes)
);

export default {
  title: 'Components/Card',
  component: Card,
  argTypes,
  args,
};

export const Default = { args: { title: 'Card Heading', showButton: true, buttonLinkText: 'Read More', buttonLinkUrl: 'google.com', titleHeadingLevel: 'h2', titleAlign: 'center', titleColor: '#d31212', content: 'Card content goes here' } };
