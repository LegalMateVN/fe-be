// A FIXED ENUM replacing promptGuidance (formerly free text) — each value
// maps directly to a dev-written prompt fragment (see
// ai/src/services/generation_service.py::STYLE_PROMPT_FRAGMENTS), avoiding
// the prompt-injection risk of an admin-authored field.
export enum ResponseStyle {
  NEUTRAL = 'neutral',
  FORMAL = 'formal',
  FRIENDLY = 'friendly',
}
