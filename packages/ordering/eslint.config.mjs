import baseConfig, {
  behaviourNeverChosenByType,
  domainObjectsExposeNoAccessors,
  everySwitchDecidesEachCase,
  spansOnlyThroughTraced,
} from '../../eslint.config.mjs';

const appendsOnlyThroughVendorScopedEvents = {
  selector: "MemberExpression[property.name='append']",
  message:
    'Appending outside VendorScopedEvents loses the vendorId metadata erasure keys off; save through a vendor-scoped repository.',
};

const eventsOfNoVendor = ['src/once-per-stream/once-per-stream.ts'];

export default [
  ...baseConfig,
  domainObjectsExposeNoAccessors,
  everySwitchDecidesEachCase,
  {
    files: ['**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', spansOnlyThroughTraced, appendsOnlyThroughVendorScopedEvents, ...behaviourNeverChosenByType],
    },
  },
  {
    files: eventsOfNoVendor,
    rules: {
      'no-restricted-syntax': ['error', spansOnlyThroughTraced, ...behaviourNeverChosenByType],
    },
  },
];
