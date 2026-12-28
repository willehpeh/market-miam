// A checkpoint is a fencing token, not a mutable cell (ADR 0036): advancing it
// requires naming the position you believe it holds, and a mismatch throws
// CheckpointConflictError. A projection's advance is called inside the transaction
// of its handler, so a conflict rolls the handler's effects back with it — a stale
// writer (another instance, or a poll in flight across a rebuild) cannot land effects
// or move the position. A processor's handler has run before its advance, so a
// conflict leaves what it did: it must be safe to repeat (ADR 0084).
export abstract class Checkpoint {
  abstract read(): Promise<number>;
  abstract advance(from: number, to: number): Promise<void>;
  // The one legitimate non-forward move: rebuild returns the position to 0
  // unconditionally, fencing out every writer that read a pre-reset position.
  abstract reset(): Promise<void>;
}
