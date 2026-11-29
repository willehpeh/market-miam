const named = (decorator, name) =>
  decorator.expression?.type === 'CallExpression' && decorator.expression.callee?.name === name;

const passing = (decorator, argument) => decorator.expression.arguments.some((given) => given.name === argument);

export const decoratedWith = (node, name, argument) =>
  (node.decorators ?? []).some(
    (decorator) => named(decorator, name) && (argument === undefined || passing(decorator, argument)),
  );
