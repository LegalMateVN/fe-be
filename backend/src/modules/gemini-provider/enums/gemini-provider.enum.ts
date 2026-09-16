// Matches the string values of GeminiProvider on the AI service side
// (Python) — ai/src/core/gemini_provider.py — sent verbatim via the
// `gemini_provider` field in the /ask, /ask/stream, /titles,
// /titles/stream payloads (see ai.service.ts).
export enum GeminiProvider {
  // Authenticates with an AI Studio API key — billed against the AI
  // Studio prepay wallet.
  AI_STUDIO = 'ai_studio',
  // Authenticates with a GCP project (ADC/service account) — billed
  // against Cloud Credit (e.g. a $300 trial).
  VERTEX_AI = 'vertex_ai',
}
