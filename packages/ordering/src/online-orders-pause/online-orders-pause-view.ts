export type OnlineOrdersPauseView =
  | { kind: 'timed'; until: string }
  | { kind: 'until-resumed' }
  | { kind: 'none' };
