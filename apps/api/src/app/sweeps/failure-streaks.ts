export class FailureStreaks {
  private wholePasses = 0;
  private bySubject = new Map<string, number>();

  passFailed(): void {
    this.wholePasses += 1;
  }

  passLeftUndone(subjects: string[]): void {
    this.wholePasses = 0;
    this.bySubject = new Map(subjects.map((subject) => [subject, (this.bySubject.get(subject) ?? 0) + 1]));
  }

  ofWholePasses(): number {
    return this.wholePasses;
  }

  of(subject: string): number {
    return this.bySubject.get(subject) ?? 0;
  }

  subjectsLeftUndone(): number {
    return this.bySubject.size;
  }

  longest(): number {
    return Math.max(this.wholePasses, ...this.bySubject.values());
  }
}
