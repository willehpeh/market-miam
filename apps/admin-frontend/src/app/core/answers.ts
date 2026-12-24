export class Answers {
  private send = (answer: () => void): void => answer();
  private delayed: (() => void) | undefined;

  delay(): void {
    this.send = (answer) => {
      this.delayed = answer;
    };
  }

  give(answer: () => void): void {
    this.send(answer);
  }

  release(): void {
    const answer = this.delayed;
    this.delayed = undefined;
    answer?.();
  }
}
