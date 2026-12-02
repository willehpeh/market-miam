import { HttpTestingController, TestRequest } from '@angular/common/http/testing';

type Body = Parameters<TestRequest['flush']>[0];

export class FakeVendorApi {
  constructor(private readonly http: HttpTestingController) {}

  registration(): ExpectedRequest {
    return this.expect('/api/vendors');
  }

  storefront(): ExpectedRequest {
    return this.expect('/api/storefront');
  }

  verify(): void {
    this.http.verify();
  }

  private expect(path: string): ExpectedRequest {
    return new ExpectedRequest(this.http.expectOne(path));
  }
}

export class ExpectedRequest {
  constructor(private readonly request: TestRequest) {}

  answer(body: Body): void {
    this.request.flush(body);
  }

  fail(status: number): void {
    this.request.flush(null, { status, statusText: 'Error' });
  }
}
