// Gemini's own thinking levels (ThinkingConfig.thinking_level, Gemini 3 and
// later), sent to the AI service as `thinking_level` with every /ask. Null
// on a ThinkingLevel row = automatic thinking (thinking_budget=-1, how every
// level worked before this column). Lower = the model thinks less, so the
// answer starts sooner; see ai/src/services/generation_service.py
// (answer_thinking_config).
export enum GeminiThinkingLevel {
  MINIMAL = 'minimal',
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
}
