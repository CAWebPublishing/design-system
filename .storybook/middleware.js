// .storybook/middleware.js
import { registerAttributesMiddleware } from './utils/attributesApi.js';
import { registerElementsMiddleware } from './utils/elementsApi.js';

export default function expressMiddleware(router) {
  registerAttributesMiddleware(router);
  registerElementsMiddleware(router);
}
