import BreadcrumbsComponent from './breadcrumbs';
import attributes from './attributes.json';
import defaultAttributes from './default-attributes.json';
import buildArgTypes from '../../../.storybook/utils/buildArgTypes';

export default {
  title: 'Components/Breadcrumbs',
  component: BreadcrumbsComponent,
  argTypes: buildArgTypes(attributes, defaultAttributes),
  args: defaultAttributes,
};

export const Breadcrumbs = (args) => <BreadcrumbsComponent {...args} />;
