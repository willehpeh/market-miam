import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { VerifiedVendor } from '@market-miam/auth';
import { AuthenticatedRequest, VERIFIED_VENDOR } from './jwt-auth.guard';
import { VendorNotVerifiedError } from './vendor-not-verified.error';

export function currentVendor(
  _data: unknown,
  context: ExecutionContext,
): VerifiedVendor {
  const vendor = context.switchToHttp().getRequest<AuthenticatedRequest>()[VERIFIED_VENDOR];
  if (!vendor) {
    throw new VendorNotVerifiedError();
  }
  return vendor;
}

export const CurrentVendor = createParamDecorator(currentVendor);
