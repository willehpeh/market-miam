const MESSAGE = 'A route that takes @CurrentVendor() must be guarded by JwtAuthGuard, on the route or its controller.';

const callTo = (decorator, name) =>
  decorator.expression?.type === 'CallExpression' && decorator.expression.callee?.name === name;

const takesCurrentVendor = (param) => (param.decorators ?? []).some((decorator) => callTo(decorator, 'CurrentVendor'));

const guardsWithJwt = (decorator) =>
  callTo(decorator, 'UseGuards') && decorator.expression.arguments.some((guard) => guard.name === 'JwtAuthGuard');

const guarded = (node) => (node.decorators ?? []).some(guardsWithJwt);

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
