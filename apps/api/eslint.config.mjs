import baseConfig, { behaviourNeverChosenByType, domainObjectsExposeNoAccessors, spansOnlyThroughTraced, routesAreGuarded } from '../../eslint.config.mjs';

const commandBusOnlyInTheGateway = {
  name: '@nestjs/cqrs',
  importNames: ['CommandBus'],
  message: 'Dispatch commands through CommandGateway; only tracing/command-gateway.ts may import CommandBus.',
};

const orderingAsksMarketDaysOnlyWhatItsContractNames = {
  name: '@market-miam/market-days',
  allowImportNames: ['HasPublishedStorefront', 'FindLiveMarketDay', 'LiveMarketDay', 'LiveDish', 'FindStall', 'StallView'],
  message: 'Ordering reaches Market Days only through the queries Market Days offers it; add the query to this list when the contract grows.',
};

const orderingAsksVendorsOnlyWhatItsContractNames = {
  name: '@market-miam/vendors',
  allowImportNames: ['FindSubdomainOfVendor', 'FindVendorAtSubdomain', 'FindVendorLegalIdentity', 'FindVatRegimeOfVendor', 'FindLegalNotice'],
  message: 'Ordering reaches Vendors only through the queries Vendors offers it; add the query to this list when the contract grows.',
};

const marketDaysKnowsNothingOfOrdering = {
  name: '@market-miam/ordering',
  message: 'Market Days is upstream of Ordering and never depends on it.',
};

const marketDaysAsksVendorsOnlyWhatItsContractNames = {
  name: '@market-miam/vendors',
  allowImportNames: ['FindSubdomainOfVendor', 'HasCompleteLegalIdentity', 'FindVatRegimeOfVendor'],
  message: 'Market Days reaches Vendors only through the queries Vendors offers it; add the query to this list when the contract grows.',
};

const vendorsKnowsNothingOfMarketDays = {
  name: '@market-miam/market-days',
  message: 'Vendors is upstream of Market Days and never depends on it.',
};

const vendorsKnowsNothingOfOrdering = {
  name: '@market-miam/ordering',
  message: 'Vendors is upstream of Ordering and never depends on it.',
};

const thePublicStorefrontAsksEachContextOnlyWhatItsContractNames = [
  {
    name: '@market-miam/market-days',
    allowImportNames: ['FindCustomerStorefront', 'CustomerStorefront'],
    message: 'The public storefront reaches Market Days only through the queries Market Days offers it; add the query to this list when the contract grows.',
  },
  {
    name: '@market-miam/vendors',
    allowImportNames: ['FindVendorAtSubdomain', 'FindLegalNotice', 'LegalNotice'],
    message: 'The public storefront reaches Vendors only through the queries Vendors offers it; add the query to this list when the contract grows.',
  },
  {
    name: '@market-miam/ordering',
    allowImportNames: ['FindOnlineOrdersPauseForCustomer', 'OnlineOrdersPauseView'],
    message: 'The public storefront reaches Ordering only through the queries Ordering offers it; add the query to this list when the contract grows.',
  },
];

const SPECS = ['**/*.spec.ts', '**/*.scenario.ts'];

const restrictedImports = (...paths) => ({ 'no-restricted-imports': ['error', { paths: [commandBusOnlyInTheGateway, ...paths] }] });

export default [
  ...baseConfig,
  domainObjectsExposeNoAccessors,
  routesAreGuarded,
  {
    // Commands must be dispatched through CommandGateway, so every command
    // is uniformly traced. Importing the raw bus anywhere else bypasses the
    // span — make that a build error rather than a review concern.
    files: ['**/*.ts'],
    rules: restrictedImports(),
  },
  {
    files: ['src/app/ordering/**/*.ts'],
    rules: {
      ...restrictedImports(orderingAsksMarketDaysOnlyWhatItsContractNames, orderingAsksVendorsOnlyWhatItsContractNames),
      'no-restricted-syntax': ['error', spansOnlyThroughTraced, ...behaviourNeverChosenByType],
    },
  },
  {
    files: ['src/app/market-days/**/*.ts'],
    rules: restrictedImports(marketDaysKnowsNothingOfOrdering),
  },
  {
    files: ['src/app/market-days/**/*.ts'],
    ignores: SPECS,
    rules: restrictedImports(marketDaysKnowsNothingOfOrdering, marketDaysAsksVendorsOnlyWhatItsContractNames),
  },
  {
    files: ['src/app/vendors/**/*.ts'],
    rules: restrictedImports(vendorsKnowsNothingOfMarketDays, vendorsKnowsNothingOfOrdering),
  },
  {
    files: ['src/app/public-storefront/**/*.ts'],
    ignores: SPECS,
    rules: restrictedImports(...thePublicStorefrontAsksEachContextOnlyWhatItsContractNames),
  },
  {
    files: ['src/app/event-sourcing/tracing/command-gateway.ts'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
];
