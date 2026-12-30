export class PersonalDataSubjectMissingError extends Error {
  constructor(subjectKey: string) {
    super(`No usable ${subjectKey} in the metadata of an event carrying personal data`);
    this.name = 'PersonalDataSubjectMissingError';
  }
}
