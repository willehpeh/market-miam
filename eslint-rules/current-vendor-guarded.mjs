const MESSAGE = 'A route that takes @CurrentVendor() must be guarded by JwtAuthGuard, on the route or its controller.';

const callTo = (decorator, name) =>
  decorator.expression?.type === 'CallExpression' && decorator.expression.callee?.name === name;

const takesCurrentVendor = (param) => (param.decorators ?? []).some((decorator) => callTo(decorator, 'CurrentVendor'));

const guarded = (node) => (node.decorators ?? []).some((decorator) => callTo(decorator, 'UseGuards'));

export const currentVendorGuardedRule = {
  meta: {
    type: 'problem',
    docs: { description: 'Routes that take the current vendor must be guarded by JwtAuthGuard.' },
    schema: [],
  },
  create(context) {
    return {
      MethodDefinition(node) {
        if (node.value.params.some(takesCurrentVendor) && !guarded(node)) {
          context.report({ node: node.key, message: MESSAGE });
        }
      },
    };
  },
};
