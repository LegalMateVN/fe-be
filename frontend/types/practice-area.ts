// Mirrors PracticeArea on the backend (src/modules/practice-area).
export interface PracticeArea {
  id: number;
  name: string;
  nameEn: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
}

// The short form embedded in lawyer responses.
export type PracticeAreaSummary = Pick<
  PracticeArea,
  "id" | "name" | "nameEn" | "slug"
>;

export interface PracticeAreaPayload {
  name: string;
  nameEn: string;
  slug: string;
  description?: string;
  sortOrder?: number;
}

export interface UpdatePracticeAreaPayload extends Partial<PracticeAreaPayload> {
  isActive?: boolean;
}
