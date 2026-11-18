// Whether a legal document still applies (ai-upgrade-plan.md Phần 4, mục
// E). Sent to the AI service, which ranks expired documents lower and makes
// the answer say "đã hết hiệu lực từ…, được thay bằng…" when it cites one.
// The same values are accepted by ai's IngestDocumentRequest.
export enum DocumentValidityStatus {
  IN_FORCE = 'in_force',
  EXPIRED = 'expired',
  PARTIALLY_EXPIRED = 'partially_expired',
}
