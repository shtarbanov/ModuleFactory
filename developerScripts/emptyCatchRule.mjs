/* The lint's own ESLint rule (lint.mjs): an empty catch, catch {} or .catch(() => {}), says in a
   comment inside it why the error can be ignored, so that no error is hidden unnoticed.
   PneumaticStudio's lint has the same rule, and tests it. */
const MESSAGE = 'an empty catch: say in a comment inside it why the error can be ignored';

/** @type {import('eslint').Rule.RuleModule} */
export const emptyCatchRule = {
  create(context) {
    const check = body => {
      if (body.type !== 'BlockStatement' || body.body.length) return;
      if (!context.sourceCode.getCommentsInside(body).length)
        context.report({ node: body, message: MESSAGE });
    };
    return {
      CatchClause: node => check(node.body),
      'CallExpression[callee.property.name="catch"] > :function.arguments': node => check(node.body)
    };
  }
};
