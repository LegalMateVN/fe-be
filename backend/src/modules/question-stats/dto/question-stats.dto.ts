// What the AI said about an answer (AskStatus in ai/src/schemas/ask.py):
// answered, no_context, lawyer_info, guide, out_of_scope, unsafe,
// prompt_injection, error, service_unavailable — plus "unknown" for
// answers written before the field existed. Kept as a string rather
// than an enum: the AI service may add one, and a status this backend
// has never heard of should still be counted, not dropped.
export class AnswerStatusCountDto {
  status: string;
  count: number;
}

// Questions the AI tagged with a practice area, whatever it answered.
export class QuestionAreaCountDto {
  slug: string;
  // Null for a slug the catalog no longer has (an area renamed or
  // removed since the question was asked).
  name: string | null;
  nameEn: string | null;
  count: number;
  // Of those, the ones the documents could not answer — the number that
  // says where the library is thin.
  unanswered: number;
}

export class QuestionPhraseDto {
  phrase: string;
  count: number;
}

export class RepeatedQuestionDto {
  question: string;
  count: number;
}

export class QuestionStatsDto {
  questions: number;
  sessions: number;
  answers: AnswerStatusCountDto[];
  areas: QuestionAreaCountDto[];
  phrases: QuestionPhraseDto[];
  repeated: RepeatedQuestionDto[];
  // The phrase and repeat tables read the newest `scanned` questions of
  // the range, at most `scanLimit` — the counts above are over all of
  // them. The screen says so when the two differ.
  scanned: number;
  scanLimit: number;
}

export class UnansweredQuestionDto {
  question: string;
  status: string;
  areaSlug: string | null;
  areaName: string | null;
  areaNameEn: string | null;
  askedAt: Date;
}
