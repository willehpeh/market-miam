export interface PaymentAccountRequest {
  send(): Promise<void>;
}
