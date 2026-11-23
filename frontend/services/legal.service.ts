import { apiClient, type ApiEnvelope } from "./api-client";
import type { LegalDocument, LegalDocumentSlug } from "@/types/legal";

// Public (no sign-in): read before there is an account. The language
// follows the Accept-Language apiClient already sends.
export async function getLegalDocument(
  slug: LegalDocumentSlug,
): Promise<LegalDocument> {
  const response = await apiClient.get<ApiEnvelope<LegalDocument>>(
    `/legal/${slug}`,
  );
  return response.data.data;
}
