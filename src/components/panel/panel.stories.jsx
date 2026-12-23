import Panel from './panel';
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
  title: 'Components/Panel',
  component: Panel,
  argTypes,
  args,
};

export const Default = { args: { title: 'Panel Heading', showButton: true, buttonLinkText: 'Read More', buttonLinkUrl: 'google.com', titleHeadingLevel: 'h2', titleAlign: 'center', titleColor: '#d31212', content: 'Panel content goes here' } };
