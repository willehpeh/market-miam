import baseConfig, {
  behaviourNeverChosenByType,
  domainObjectsExposeNoAccessors,
  everySwitchDecidesEachCase,
  spansOnlyThroughTraced,
} from '../../eslint.config.mjs';

export default [
  ...baseConfig,
  domainObjectsExposeNoAccessors,
  everySwitchDecidesEachCase,
  {
    files: ['**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', spansOnlyThroughTraced, ...behaviourNeverChosenByType],
    },
  },
];
