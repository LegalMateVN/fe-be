// Khớp giá trị chuỗi với GeminiProvider bên AI service (Python) —
// ai/src/core/gemini_provider.py — gửi nguyên văn qua field `gemini_provider`
// trong payload /ask, /ask/stream, /titles, /titles/stream (xem ai.service.ts).
export enum GeminiProvider {
  // Xác thực bằng API key AI Studio — trừ tiền vào ví Prepay AI Studio.
  AI_STUDIO = 'ai_studio',
  // Xác thực bằng project GCP (ADC/service account) — trừ vào Cloud Credit
  // (vd gói dùng thử $300).
  VERTEX_AI = 'vertex_ai',
}
