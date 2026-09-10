// ENUM CỐ ĐỊNH thay cho promptGuidance (text tự do trước đây) — mỗi giá trị
// map cứng sang 1 đoạn prompt do dev viết (xem
// ai/src/services/generation_service.py::STYLE_PROMPT_FRAGMENTS), tránh rủi
// ro tiêm prompt qua field admin tự viết tay.
export enum ResponseStyle {
  NEUTRAL = 'neutral',
  FORMAL = 'formal',
  FRIENDLY = 'friendly',
}
