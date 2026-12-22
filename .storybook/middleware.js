// .storybook/middleware.js
import { registerAttributesMiddleware } from './utils/attributesApi.js';

export default function expressMiddleware(router) {
  registerAttributesMiddleware(router);
}
