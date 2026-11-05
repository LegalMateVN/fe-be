import { normalizeQuestion, phrasesOf } from './vn-text';

// One question as the statistics read it.
export interface AskedQuestion {
  sessionId: number;
  content: string;
  createdAt: Date;
}

// One answer, which is where the AI's verdict and the practice area it
// tagged the turn with live (see ChatMessage.status / practiceArea).
export interface GivenAnswer {
  sessionId: number;
  status: string | null;
  practiceArea: string | null;
  createdAt: Date;
}

export interface PhraseCount {
  phrase: string;
  // Counted per conversation, not per message: someone asking the same
  // thing five times in one session moves this by one.
  count: number;
}

export interface RepeatedQuestion {
  question: string;
  count: number;
}

export interface PairedQuestion {
  question: string;
  status: string | null;
  practiceArea: string | null;
  askedAt: Date;
}

// The answers that mean "the assistant could not help": the first is the
// one that matters (the question was in scope but the documents held no
// answer), the others are kept so the screen's percentages add up.
export const UNANSWERED_STATUSES = [
  'no_context',
  'out_of_scope',
  'error',
  'service_unavailable',
];

// How many rounds of joining windows to allow — a guard, not a limit
// anyone should reach: each round makes the phrase one syllable longer.
const MAX_JOIN_ROUNDS = 20;

// Phrases ranked by how many conversations used them.
//
// Counting every run of syllables means one expression arrives as a
// pile of overlapping windows: "hợp đồng lao động" leaves "hợp đồng
// lao" and "đồng lao động" in exactly the same conversations. Two steps
// put it back together.
//
// First, windows that overlap and appear in exactly the same
// conversations are joined into the phrase they are windows of — the
// same conversations, not merely the same number of them, so two
// phrases that happen to be asked equally often are never glued into
// something nobody said.
//
// Then a phrase inside a longer one counted at least as often is
// dropped: it says nothing the longer one does not. A phrase used more
// widely than its longer form ("lao động" in five conversations, "hợp
// đồng lao động" in two) stays, because there the difference is the
// point.
export function rankPhrases(
  questions: AskedQuestion[],
  limit: number,
): PhraseCount[] {
  const sessionsByPhrase = new Map<string, Set<number>>();
  for (const question of questions) {
    for (const phrase of phrasesOf(question.content)) {
      const sessions = sessionsByPhrase.get(phrase) ?? new Set<number>();
      sessions.add(question.sessionId);
      sessionsByPhrase.set(phrase, sessions);
    }
  }

  // Most phrases are said once and can never reach the table, so the
  // work below — which weighs every candidate against every other —
  // only ever sees the head of the list. Windows of one expression
  // share a count and sort together, so none of them is left behind on
  // the wrong side of the cut.
  const candidates = [...sessionsByPhrase]
    .map(([phrase, sessions]) => ({ phrase, sessions }))
    .sort(byRank)
    .slice(0, Math.max(limit * 20, 200));

  const joined = joinWindows(candidates);
  const countByPhrase = new Map(
    joined.map(({ phrase, sessions }) => [phrase, sessions.size]),
  );

  return joined
    .filter(
      ({ phrase, sessions }) =>
        // A phrase one conversation used is not a common one, and a
        // table of them is mostly stray halves of single questions.
        sessions.size > 1 &&
        joined.every(
          (other) =>
            other.phrase === phrase ||
            !contains(other.phrase, phrase) ||
            other.sessions.size < sessions.size,
        ),
    )
    .map(({ phrase }) => ({
      phrase,
      count: countByPhrase.get(phrase) ?? 0,
    }))
    .sort(
      (left, right) =>
        right.count - left.count || left.phrase.localeCompare(right.phrase),
    )
    .slice(0, limit);
}

interface PhraseSessions {
  phrase: string;
  sessions: Set<number>;
}

// Most conversations first, and within that the longest phrase, so a
// phrase is always read before the windows of it.
function byRank(left: PhraseSessions, right: PhraseSessions): number {
  return (
    right.sessions.size - left.sessions.size ||
    right.phrase.split(' ').length - left.phrase.split(' ').length ||
    left.phrase.localeCompare(right.phrase)
  );
}

// Overlapping windows of one expression, put back together. Only
// phrases from exactly the same conversations are joined (`signature`),
// so this cannot invent a phrase out of two that are merely as popular
// as each other.
function joinWindows(candidates: PhraseSessions[]): PhraseSessions[] {
  const groups = new Map<string, PhraseSessions[]>();
  for (const candidate of candidates) {
    const key = signature(candidate.sessions);
    groups.set(key, [...(groups.get(key) ?? []), candidate]);
  }

  const joined: PhraseSessions[] = [];
  for (const group of groups.values()) {
    let phrases = group.map((candidate) => candidate.phrase);
    for (let round = 0; round < MAX_JOIN_ROUNDS; round += 1) {
      const next = joinOnce(phrases);
      if (next.length === phrases.length) break;
      phrases = next;
    }
    for (const phrase of new Set(phrases)) {
      joined.push({ phrase, sessions: group[0].sessions });
    }
  }
  return joined;
}

// One join per call: the phrase that swallowed its neighbour goes back
// in the list, so a longer run keeps growing on the next round.
function joinOnce(phrases: string[]): string[] {
  for (const left of phrases) {
    for (const right of phrases) {
      if (left === right) continue;
      const extended = extend(left, right);
      if (!extended) continue;
      return [
        extended,
        ...phrases.filter((phrase) => phrase !== left && phrase !== right),
      ];
    }
  }
  return phrases;
}

// `right` carries `left` one syllable further ("hợp đồng lao" + "đồng
// lao động"), giving the phrase both are a window of. Null when they do
// not line up that way.
function extend(left: string, right: string): string | null {
  const tail = right.split(' ');
  const overlap = tail.length - 1;
  if (overlap < 1) return null;
  const head = left.split(' ');
  if (head.length < overlap) return null;
  const end = head.slice(head.length - overlap).join(' ');
  if (end !== tail.slice(0, overlap).join(' ')) return null;
  return [...head, tail[tail.length - 1]].join(' ');
}

function signature(sessions: Set<number>): string {
  return [...sessions].sort((left, right) => left - right).join(',');
}

// The same question asked again, by anyone: normalized so spacing, case
// and a trailing "?" do not split one question into several rows. The
// wording shown is the one asked most recently.
export function rankRepeated(
  questions: AskedQuestion[],
  limit: number,
): RepeatedQuestion[] {
  const groups = new Map<string, { latest: AskedQuestion; count: number }>();
  for (const question of questions) {
    const key = normalizeQuestion(question.content);
    if (!key) continue;
    const group = groups.get(key);
    if (!group) {
      groups.set(key, { latest: question, count: 1 });
      continue;
    }
    group.count += 1;
    if (question.createdAt > group.latest.createdAt) group.latest = question;
  }

  return [...groups.values()]
    .filter((group) => group.count > 1)
    .sort(
      (left, right) =>
        right.count - left.count ||
        right.latest.createdAt.getTime() - left.latest.createdAt.getTime(),
    )
    .slice(0, limit)
    .map((group) => ({ question: group.latest.content, count: group.count }));
}

// The question each answer was given to: the last thing the person said
// in that conversation before the answer was written. Mongo keeps the
// two as separate documents and there is no id joining them, so the
// pairing is by time within a session — which is also why an answer
// whose question is older than the window being read is left out rather
// than guessed at.
export function pairQuestions(
  answers: GivenAnswer[],
  questions: AskedQuestion[],
): PairedQuestion[] {
  const bySession = new Map<number, AskedQuestion[]>();
  for (const question of questions) {
    const list = bySession.get(question.sessionId) ?? [];
    list.push(question);
    bySession.set(question.sessionId, list);
  }
  for (const list of bySession.values()) {
    list.sort(
      (left, right) => left.createdAt.getTime() - right.createdAt.getTime(),
    );
  }

  const paired: PairedQuestion[] = [];
  for (const answer of answers) {
    const asked = bySession.get(answer.sessionId);
    if (!asked) continue;
    let question: AskedQuestion | undefined;
    for (const candidate of asked) {
      if (candidate.createdAt > answer.createdAt) break;
      question = candidate;
    }
    if (!question) continue;
    paired.push({
      question: question.content,
      status: answer.status,
      practiceArea: answer.practiceArea,
      askedAt: question.createdAt,
    });
  }
  return paired;
}

// Whether `inner` is a whole-word run inside `outer`.
function contains(outer: string, inner: string): boolean {
  if (outer.length <= inner.length) return false;
  return ` ${outer} `.includes(` ${inner} `);
}
