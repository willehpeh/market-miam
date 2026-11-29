import { describe, expect, it } from 'vitest';
import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { operatorLineageGuardedRule } from '../../../eslint-rules/operator-lineage-guarded.mjs';

function lint(code: string): Linter.LintMessage[] {
  return new Linter().verify(
    code,
    {
      files: ['**/*.ts'],
      languageOptions: { parser: tseslint.parser as Linter.Parser },
      plugins: { auth: { rules: { 'operator-lineage-guarded': operatorLineageGuardedRule } } },
      rules: { 'auth/operator-lineage-guarded': 'error' },
    },
    'ops.controller.ts',
  );
}

describe('operator lineage guarded lint rule', () => {
  it('reports a controller that runs the operator lineage without OperatorAuthGuard', () => {
    const messages = lint(`
      @Controller('ops')
      @UseInterceptors(OperatorLineageInterceptor)
      class OpsController {
        @Get('accounts')
        accountList() {}
      }
    `);

    expect(messages.map(({ message }) => message)).toEqual([
      'A controller that runs the operator lineage must be guarded by OperatorAuthGuard on its class.',
    ]);
  });

  it('accepts a controller guarded by OperatorAuthGuard', () => {
    const messages = lint(`
      @Controller('ops')
      @UseGuards(OperatorAuthGuard)
      @UseInterceptors(OperatorLineageInterceptor)
      class OpsController {
        @Get('accounts')
        accountList() {}
      }
    `);

    expect(messages).toEqual([]);
  });

  it('reports a controller guarded by another guard alone', () => {
    const messages = lint(`
      @Controller('ops')
      @UseGuards(JwtAuthGuard)
      @UseInterceptors(OperatorLineageInterceptor)
      class OpsController {
        @Get('accounts')
        accountList() {}
      }
    `);

    expect(messages).toHaveLength(1);
  });

  it('reports a route that runs the operator lineage in a controller without OperatorAuthGuard', () => {
    const messages = lint(`
      @Controller('ops')
      class OpsController {
        @Get('accounts')
        @UseInterceptors(OperatorLineageInterceptor)
        accountList() {}
      }
    `);

    expect(messages).toHaveLength(1);
  });
});
