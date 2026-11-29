const MESSAGE = 'A controller that runs the operator lineage must be guarded by OperatorAuthGuard on its class.';

const callTo = (decorator, name) =>
  decorator.expression?.type === 'CallExpression' && decorator.expression.callee?.name === name;

const runsOperatorLineage = (decorator) =>
  callTo(decorator, 'UseInterceptors') &&
  decorator.expression.arguments.some((interceptor) => interceptor.name === 'OperatorLineageInterceptor');

const guardsOperators = (decorator) =>
  callTo(decorator, 'UseGuards') && decorator.expression.arguments.some((guard) => guard.name === 'OperatorAuthGuard');

const guarded = (node) => (node.decorators ?? []).some(guardsOperators);

export const operatorLineageGuardedRule = {
  meta: {
    type: 'problem',
    docs: { description: 'Controllers that run the operator lineage must be guarded by OperatorAuthGuard.' },
    schema: [],
  },
  create(context) {
    return {
      ClassDeclaration(node) {
        const runsLineage = [node, ...node.body.body].some((decorated) => (decorated.decorators ?? []).some(runsOperatorLineage));
        if (runsLineage && !guarded(node)) {
          context.report({ node: node.id ?? node, message: MESSAGE });
        }
      },
    };
  },
};
