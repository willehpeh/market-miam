export class FailureStreaks {
  private wholePasses = 0;
  private bySubject = new Map<string, number>();

  passFailed(): void {
    this.wholePasses += 1;
  }

  passEndedWith(subjectsFailing: string[]): void {
    this.wholePasses = 0;
    this.bySubject = new Map(subjectsFailing.map((subject) => [subject, this.of(subject) + 1]));
  }

  ofWholePasses(): number {
    return this.wholePasses;
  }

  of(subject: string): number {
    return this.bySubject.get(subject) ?? 0;
  }

  subjectsFailing(): number {
    return this.bySubject.size;
  }

  longest(): number {
    return Math.max(this.wholePasses, ...this.bySubject.values());
  }
}
