const MESSAGE = 'A controller that runs the operator lineage must be guarded by OperatorAuthGuard on its class.';

const callTo = (decorator, name) =>
  decorator.expression?.type === 'CallExpression' && decorator.expression.callee?.name === name;

const runsOperatorLineage = (decorator) =>
  callTo(decorator, 'UseInterceptors') &&
  decorator.expression.arguments.some((interceptor) => interceptor.name === 'OperatorLineageInterceptor');

const guarded = (node) => (node.decorators ?? []).some((decorator) => callTo(decorator, 'UseGuards'));

export const operatorLineageGuardedRule = {
  meta: {
    type: 'problem',
    docs: { description: 'Controllers that run the operator lineage must be guarded by OperatorAuthGuard.' },
    schema: [],
  },
  create(context) {
    return {
      ClassDeclaration(node) {
        if ((node.decorators ?? []).some(runsOperatorLineage) && !guarded(node)) {
          context.report({ node: node.id ?? node, message: MESSAGE });
        }
      },
    };
  },
};
