import { describe, expect, it } from 'vitest';
import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { currentVendorGuardedRule } from '../../../eslint-rules/current-vendor-guarded.mjs';

function lint(code: string): Linter.LintMessage[] {
  return new Linter().verify(
    code,
    {
      files: ['**/*.ts'],
      languageOptions: { parser: tseslint.parser as Linter.Parser },
      plugins: { auth: { rules: { 'current-vendor-guarded': currentVendorGuardedRule } } },
      rules: { 'auth/current-vendor-guarded': 'error' },
    },
    'catalogue.controller.ts',
  );
}

describe('current vendor guarded lint rule', () => {
  it('reports a route that takes the current vendor without JwtAuthGuard', () => {
    const messages = lint(`
      @Controller('catalogue')
      class CatalogueController {
        @Get()
        list(@CurrentVendor() vendor: VerifiedVendor) {}
      }
    `);

    expect(messages.map(({ message }) => message)).toEqual([
      'A route that takes @CurrentVendor() must be guarded by JwtAuthGuard, on the route or its controller.',
    ]);
  });

  it('accepts a route guarded by JwtAuthGuard', () => {
    const messages = lint(`
      @Controller('catalogue')
      class CatalogueController {
        @Get()
        @UseGuards(JwtAuthGuard)
        list(@CurrentVendor() vendor: VerifiedVendor) {}
      }
    `);

    expect(messages).toEqual([]);
  });

  it('reports a route guarded by another guard alone', () => {
    const messages = lint(`
      @Controller('catalogue')
      class CatalogueController {
        @Get()
        @UseGuards(OperatorAuthGuard)
        list(@CurrentVendor() vendor: VerifiedVendor) {}
      }
    `);

    expect(messages).toHaveLength(1);
  });

  it('accepts a route whose controller is guarded by JwtAuthGuard', () => {
    const messages = lint(`
      @Controller('catalogue')
      @UseGuards(JwtAuthGuard)
      class CatalogueController {
        @Get()
        list(@CurrentVendor() vendor: VerifiedVendor) {}
      }
    `);

    expect(messages).toEqual([]);
  });
});
