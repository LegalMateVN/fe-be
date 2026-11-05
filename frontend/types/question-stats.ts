// Mirrors the backend's question-stats DTOs
// (src/modules/question-stats/dto/question-stats.dto.ts).

export interface AnswerStatusCount {
  // AskStatus from the AI service, or "unknown" for an answer written
  // before the field existed. Left as a string: a status this frontend
  // has no label for is still shown, under its raw name.
  status: string;
  count: number;
}

export interface QuestionAreaCount {
  slug: string;
  // Null for an area the catalog no longer has.
  name: string | null;
  nameEn: string | null;
  count: number;
  unanswered: number;
}

export interface QuestionPhrase {
  phrase: string;
  count: number;
}

export interface RepeatedQuestion {
  question: string;
  count: number;
}

export interface QuestionStats {
  questions: number;
  sessions: number;
  answers: AnswerStatusCount[];
  areas: QuestionAreaCount[];
  phrases: QuestionPhrase[];
  repeated: RepeatedQuestion[];
  scanned: number;
  scanLimit: number;
}

export interface UnansweredQuestion {
  question: string;
  status: string;
  areaSlug: string | null;
  areaName: string | null;
  areaNameEn: string | null;
  askedAt: string;
}
