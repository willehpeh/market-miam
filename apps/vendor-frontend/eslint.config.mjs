import nx from '@nx/eslint-plugin';
import baseConfig, { behaviourNeverChosenByType, spansOnlyThroughTraced } from '../../eslint.config.mjs';

const kindsAreReadHere = [
  'src/app/market-prices/dish-market-price.ts',
  'src/app/qr-code/canvas.qr-code-export.ts',
];

export default [
  ...nx.configs['flat/angular'],
  ...nx.configs['flat/angular-template'],
  ...baseConfig,
  {
    files: ['**/*.ts'],
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'mm',
          style: 'camelCase',
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'mm',
          style: 'kebab-case',
        },
      ],
    },
  },
  {
    files: ['**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', spansOnlyThroughTraced, ...behaviourNeverChosenByType],
    },
  },
  {
    files: kindsAreReadHere,
    rules: {
      'no-restricted-syntax': ['error', spansOnlyThroughTraced],
    },
  },
  {
    files: ['**/*.html'],
    rules: {},
  },
];
