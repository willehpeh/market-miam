import { DynamicModule, FactoryProvider, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { OperatorTokenVerifier } from '@market-miam/auth';
import { InvalidTokenFilter } from './invalid-token.filter';
import { NotAnOperatorFilter } from './not-an-operator.filter';
import { OperatorAuthGuard } from './operator-auth.guard';

export interface OperatorAuthModuleAsyncOptions {
  useFactory: FactoryProvider<OperatorTokenVerifier | Promise<OperatorTokenVerifier>>['useFactory'];
  inject?: FactoryProvider['inject'];
}

/**
 * The operator counterpart of {@link AuthModule}: binds the app's
 * {@link OperatorTokenVerifier} and pairs it with {@link OperatorAuthGuard}. Kept
 * separate so the vendor and operator verifiers never share a binding.
 */
@Module({})
export class OperatorAuthModule {
  static forRootAsync(options: OperatorAuthModuleAsyncOptions): DynamicModule {
    return {
      module: OperatorAuthModule,
      global: true,
      providers: [
        {
          provide: OperatorTokenVerifier,
          useFactory: options.useFactory,
          inject: options.inject,
        },
        OperatorAuthGuard,
        { provide: APP_FILTER, useClass: NotAnOperatorFilter },
        { provide: APP_FILTER, useClass: InvalidTokenFilter },
      ],
      exports: [OperatorTokenVerifier, OperatorAuthGuard],
    };
  }
}
