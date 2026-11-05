// Turning a question into phrases worth counting.
//
// Vietnamese writes one word as several syllables separated by spaces
// ("hợp đồng", "quyền sử dụng đất"), so counting single tokens says
// almost nothing: the interesting unit is a short run of syllables. No
// tokenizer model here on purpose — counting short syllable runs and
// throwing away the ones made of grammar words gets close enough to
// "what are people asking about", stays reproducible (the same data
// always gives the same table) and costs no Gemini quota. See the
// admin's popular-question screen (README, Admin features).

// Grammar words, polite particles and question words: they appear in
// nearly every question, so a phrase that starts or ends with one is
// noise ("của tôi", "cho tôi hỏi"). Kept deliberately short — a word
// that carries meaning in a legal question ("luật", "đất", "hợp đồng")
// must never be in here.
const STOPWORDS = new Set([
  'a',
  'ạ',
  'ai',
  'anh',
  'bao',
  'bị',
  'bạn',
  'các',
  'cho',
  'chưa',
  'chị',
  'có',
  'cũng',
  'của',
  'cần',
  'do',
  'em',
  'gì',
  'hay',
  'hoặc',
  'khi',
  'không',
  'là',
  'làm',
  'lúc',
  'lại',
  'mà',
  'mình',
  'muốn',
  'nay',
  'này',
  'nhiêu',
  'nhé',
  'nhưng',
  'như',
  'nào',
  'nên',
  'nếu',
  'nữa',
  'phải',
  'quá',
  'ra',
  'rất',
  'rồi',
  'sao',
  'sẽ',
  'thì',
  'thế',
  'tôi',
  'từ',
  'và',
  'vào',
  'vậy',
  'về',
  'với',
  'xin',
  'ở',
  'đi',
  'đã',
  'đang',
  'đâu',
  'được',
  'đó',
  'ấy',
]);

// A single syllable is rarely a word on its own ("chứng", "công" mean
// nothing apart), so counting starts at two — the syllables that do
// stand alone ("đất", "thuế", "nợ") still reach the table inside the
// expressions they are asked about.
export const MIN_PHRASE_WORDS = 2;

// How many syllables a counted phrase may run to. Long enough that a
// whole expression ("giấy chứng nhận quyền sử dụng đất") is counted as
// itself instead of only as overlapping windows, which is what lets the
// ranking drop the windows (rankPhrases).
export const MAX_PHRASE_WORDS = 6;

// Lowercased, punctuation gone, spaces collapsed. Two questions that
// differ only in spacing, case or a trailing "?" normalize to the same
// string, which is what makes "asked more than once" countable.
export function normalizeQuestion(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(text: string): string[] {
  const normalized = normalizeQuestion(text);
  return normalized ? normalized.split(' ') : [];
}

export function isStopword(word: string): boolean {
  return STOPWORDS.has(word);
}

// Every MIN_PHRASE_WORDS..maxWords run of the question, minus the ones that
// open or close on a grammar word and the ones that are only digits.
// Returned as a Set: a phrase repeated inside one question still counts
// once, so a rambling message cannot outvote everyone else.
export function phrasesOf(
  text: string,
  maxWords = MAX_PHRASE_WORDS,
): Set<string> {
  const words = tokenize(text);
  const phrases = new Set<string>();
  for (let start = 0; start < words.length; start += 1) {
    if (isStopword(words[start])) continue;
    for (
      let size = MIN_PHRASE_WORDS;
      size <= maxWords && start + size <= words.length;
      size += 1
    ) {
      const last = words[start + size - 1];
      if (isStopword(last)) continue;
      const phrase = words.slice(start, start + size).join(' ');
      if (/^\d+$/.test(phrase)) continue;
      phrases.add(phrase);
    }
  }
  return phrases;
}
