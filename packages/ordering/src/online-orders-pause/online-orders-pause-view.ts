export type OnlineOrdersPauseView =
  | { kind: 'timed'; since: string; until: string }
  | { kind: 'until-resumed'; since: string }
  | { kind: 'none' };
