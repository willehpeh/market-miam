export interface EventSetAside {
  processor: string;
  position: number;
  tries: number;
  setAsideAt: string;
  error: { type: string; code?: string };
  eventType: string;
  vendorId?: string;
}
