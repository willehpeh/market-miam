import { decoratedWith } from './decorators.mjs';

const MESSAGE = 'A route that takes @CurrentVendor() must be guarded by JwtAuthGuard, on the route or its controller.';

const takesCurrentVendor = (param) => decoratedWith(param, 'CurrentVendor');

const guarded = (node) => decoratedWith(node, 'UseGuards', 'JwtAuthGuard');

export const currentVendorGuardedRule = {
  meta: {
    type: 'problem',
    docs: { description: 'Routes that take the current vendor must be guarded by JwtAuthGuard.' },
    schema: [],
  },
  create(context) {
    return {
      MethodDefinition(node) {
        const controller = node.parent.parent;
        if (node.value.params.some(takesCurrentVendor) && !guarded(node) && !guarded(controller)) {
          context.report({ node: node.key, message: MESSAGE });
        }
      },
    };
  },
};
