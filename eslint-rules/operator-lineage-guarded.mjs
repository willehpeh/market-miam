import { decoratedWith } from './decorators.mjs';

const MESSAGE = 'A controller that runs the operator lineage must be guarded by OperatorAuthGuard on its class.';

const runsOperatorLineage = (node) => decoratedWith(node, 'UseInterceptors', 'OperatorLineageInterceptor');

const guarded = (node) => decoratedWith(node, 'UseGuards', 'OperatorAuthGuard');

export const operatorLineageGuardedRule = {
  meta: {
    type: 'problem',
    docs: { description: 'Controllers that run the operator lineage must be guarded by OperatorAuthGuard.' },
    schema: [],
  },
  create(context) {
    return {
      ClassDeclaration(node) {
        if ([node, ...node.body.body].some(runsOperatorLineage) && !guarded(node)) {
          context.report({ node: node.id ?? node, message: MESSAGE });
        }
      },
    };
  },
};
