// Mirrors LegalTopic on the backend (src/modules/document/legal-topic.service.ts):
// one article of an ingested legal document.
export interface LegalTopic {
  // "Điều 18"
  article: string;
  // "Che giấu tội phạm"
  articleTitle: string;
  documentTitle: string;
}
