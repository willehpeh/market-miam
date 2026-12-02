export class Answers {
  private send = (answer: () => void): void => answer();
  private held: (() => void) | undefined;

  holdBack(): void {
    this.send = (answer) => {
      this.held = answer;
    };
  }

  give(answer: () => void): void {
    this.send(answer);
  }

  release(): void {
    const answer = this.held;
    this.held = undefined;
    answer?.();
  }
}
