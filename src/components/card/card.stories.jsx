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

export const Default = { args: { title: 'Card Heading', showButton: true, buttonLinkText: 'Read More', buttonLinkUrl: '#', titleHeadingLevel: 'h4',  titleColor: '', content: 'Card content goes here', showTitle: true, showFooter: true, footer: 'Card Footer', showImage: false, image: ['blob:http://danny.com:9090/9f398894-1fdc-4f53-a0a9-ca03f784db2d'] } };
export const Standout = { args: { layout: 'standout', showTitle: true, showImage: false, image: ['blob:http://danny.com:9090/9f398894-1fdc-4f53-a0a9-ca03f784db2d'], title: 'Card Heading', content: 'Card content goes here', showButton: true, buttonLinkText: 'Read More', buttonLinkUrl: '#', showFooter: true, footer: 'Card Footer', titleHeadingLevel: 'h4', titleColor: '', contentBgColor: '', footerColor: '' } };
export const Overstated = { args: { layout: 'overstated', showTitle: true, showImage: false, image: ['blob:http://danny.com:9090/9f398894-1fdc-4f53-a0a9-ca03f784db2d'], title: 'Card Heading', content: 'Card content goes here', showButton: true, buttonLinkText: 'Read More', buttonLinkUrl: '#', showFooter: true, footer: 'Card Footer', titleHeadingLevel: 'h4', titleColor: '', contentBgColor: '', footerColor: '' } };
export const Understated = { args: { layout: 'understated', showTitle: true, showImage: false, image: ['blob:http://danny.com:9090/9f398894-1fdc-4f53-a0a9-ca03f784db2d'], title: 'Card Heading', content: 'Card content goes here', showButton: true, buttonLinkText: 'Read More', buttonLinkUrl: '#', showFooter: true, footer: 'Card Footer', titleHeadingLevel: 'h4', titleColor: '', contentBgColor: '', footerColor: '' } };
