import baseConfig, {
  behaviourNeverChosenByType,
  domainObjectsExposeNoAccessors,
  everySwitchDecidesEachCase,
  spansOnlyThroughTraced,
} from '../../eslint.config.mjs';

// Erasure and shredding find a vendor's events by the vendorId in their metadata,
// and VendorScopedEvents.save, in the shared kernel, is the only place that stamp
// is written. An append reaching the store by any other route produces events that
// look fine and are invisible to erasure, so this package never appends itself: it
// saves through a vendor-scoped repository. Scoped here rather than at the root:
// the frontends append to FormData, and the api specs seed streams through the
// store on purpose.
const appendsOnlyThroughVendorScopedEvents = {
  selector: "MemberExpression[property.name='append']",
  message:
    'Appending outside VendorScopedEvents loses the vendorId metadata erasure keys off; save through a vendor-scoped repository.',
};

const storedPricesAreReadIntoTheirKindHere = ['src/catalogue/item/dish-prices.ts'];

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
    files: storedPricesAreReadIntoTheirKindHere,
    rules: {
      'no-restricted-syntax': ['error', spansOnlyThroughTraced, appendsOnlyThroughVendorScopedEvents],
    },
  },
];
