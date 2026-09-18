// Finds & scrolls to the exact passage matching a citation within
// document content already rendered to the DOM (DOCX via docx-preview,
// TXT rendered raw). Since a citation (see types/chat.ts) has no page
// number/offset — only labels "Điều X" / "Khoản Y" / "Điểm Z" and the
// `content` excerpt — matching works by finding those exact
// labels/excerpts right within the displayed text, instead of relying on
// a physical position in the source file.

export interface CitationHints {
  article?: string | null;
  clause?: string | null;
  point?: string | null;
  q?: string | null;
  // The article's real content (citation.content) — used as an "anchor"
  // to pick the correct position among multiple "Điều N" label matches
  // (see findBestArticleMatch): the "Điều 1" label can appear repeated as
  // a cross-reference sentence ("...as provided in Điều 1 of Resolution
  // No...") sitting BEFORE the real article heading in the text, so the
  // first match can't just be taken as-is.
  content?: string | null;
  // 1-indexed page the citation's chunk starts on (see LegalChunker on
  // the AI service side), or null/undefined when unknown. NOT used by
  // findCitationMatch below — that function only locates a position
  // within already-extracted text. This is a PHYSICAL fallback consumed
  // directly by PdfCitationViewer: when a scanned PDF page has no text
  // layer to search (findCitationMatch finds nothing), the viewer still
  // jumps to this page instead of guessing.
  page?: number | null;
}

interface TextSegment {
  node: Text;
  start: number;
}

export interface FlattenedText {
  text: string;
  segments: TextSegment[];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Whitespace/newlines in the search label don't necessarily match exactly
// against the real whitespace in the rendered DOM (docx-preview can
// insert extra whitespace/tags between words) — replaces every space in
// the label with \s+ for more flexible matching.
function toFlexiblePattern(value: string): string {
  return escapeRegExp(value.trim()).replace(/\s+/g, "\\s+");
}

// Walks every text node in `root`, joining them into one continuous
// string along with a character position -> (text node, offset within
// node) map, so a <mark> can be split/wrapped at the right position once
// a match is found on the joined string.
export function flattenTextNodes(root: HTMLElement): FlattenedText {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parentTag = node.parentElement?.tagName;
      if (parentTag === "SCRIPT" || parentTag === "STYLE") {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  let text = "";
  const segments: TextSegment[] = [];
  let node = walker.nextNode();
  while (node) {
    const textNode = node as Text;
    if (textNode.data) {
      segments.push({ node: textNode, start: text.length });
      text += textNode.data;
    }
    node = walker.nextNode();
  }

  return { text, segments };
}

function locate(
  segments: TextSegment[],
  offset: number,
): { node: Text; localOffset: number } | null {
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    if (segments[i].start <= offset) {
      return { node: segments[i].node, localOffset: offset - segments[i].start };
    }
  }
  return null;
}

// "Điều 1" must not be treated as a match inside "Điều 12"/"Điều 10" —
// blocked by requiring the character right after the match to not be a
// digit (matching the approach on the AI service side, see
// ask_service.py _is_citation_referenced).
function isBoundaryOk(text: string, matchEnd: number): boolean {
  const nextChar = text[matchEnd];
  return !nextChar || !/\d/.test(nextChar);
}

// citation.clause/point (see types/chat.ts) is always a display label
// shaped "Khoản N" / "Điểm x" (see
// LegalChunker._split_article_into_child_chunks and
// _split_clause_into_point_chunks on the AI service side) — BUT the
// ORIGINAL legal text never writes the word "Khoản"/"Điểm" before the
// number, only "N." / "N)" (a clause) or "x." / "x)" (a point, lowercase
// letter) — see LegalStructureDetector._detect_clause/_detect_point.
// Searching for the literal string "Khoản 1" in the displayed content
// would never find it, the raw number/letter must be extracted first.
function rawClauseNumber(clauseLabel?: string | null): string | null {
  if (!clauseLabel) return null;
  return clauseLabel.replace(/^Khoản\s+/i, "").trim() || null;
}

function rawPointLetter(pointLabel?: string | null): string | null {
  if (!pointLabel) return null;
  return pointLabel.replace(/^Điểm\s+/i, "").trim() || null;
}

// A footnote number (e.g. a point/clause once amended by another law) is
// often inserted by the PDF/browser RIGHT IN BETWEEN a label's closing
// character ("d)", "1.") and the real content, swallowing the whitespace
// that should be there (e.g. the text layer is actually
// "d)\n3\nNghiêm trị..." instead of "d) Nghiêm trị..." — looking at the
// source PDF, "3" here is the footnote number, not whitespace). Allows
// any run of whitespace/digits to be interspersed before requiring real
// whitespace — still blocks a currency amount like "1.000.000" since "."
// isn't in this character class, so hitting the 2nd period stops the
// match and it fails to find the required whitespace after it.
const HEADING_TRAILING_NOISE = "[\\s\\d]*\\s";

// Matches exactly how LegalStructureDetector._detect_clause recognizes a
// line as the "start of a clause": a number (optionally parenthesized)
// then "." or ")" then whitespace. Doesn't require being at the start of
// a line (content rendered to the DOM, especially from DOCX, loses all
// reliable line boundaries once text nodes are joined) — only blocks a
// preceding digit (so it doesn't wrongly match "1." inside "10.") and a
// currency amount like "1.000.000" (no whitespace right after the
// period).
function findClauseHeading(
  text: string,
  clauseNumber: string,
  from: number,
  to: number,
): { start: number; end: number } | null {
  const pattern = new RegExp(
    `(?<!\\d)\\(?${escapeRegExp(clauseNumber)}\\)?[.)]${HEADING_TRAILING_NOISE}`,
    "g",
  );
  pattern.lastIndex = Math.max(from, 0);
  const match = pattern.exec(text);
  if (!match || match.index >= to) return null;
  return { start: match.index, end: match.index + match[0].length - 1 };
}

// Similarly, matches LegalStructureDetector._detect_point: one letter
// then "." or ")" then whitespace (no parentheses around the letter).
function findPointHeading(
  text: string,
  pointLetter: string,
  from: number,
  to: number,
): { start: number; end: number } | null {
  const pattern = new RegExp(
    `(?<![a-zA-ZđĐ])${escapeRegExp(pointLetter)}[.)]${HEADING_TRAILING_NOISE}`,
    "gi",
  );
  pattern.lastIndex = Math.max(from, 0);
  const match = pattern.exec(text);
  if (!match || match.index >= to) return null;
  return { start: match.index, end: match.index + match[0].length - 1 };
}

// The start position of ANY next clause (regardless of its number) after
// `from` — used as the upper bound when searching for a point inside a
// specific clause, avoiding searching too far into the next clause's
// content if the current one doesn't have enough points to find. The
// \d{1,2} limit (not \d+) is DELIBERATE: a clause in real legal text
// never numbers past 2 digits, whereas a PDF exported from LibreOffice
// can repeat a footnote verbatim at the top of the next page when that
// footnote sits right at the page edge (a LibreOffice pagination bug,
// seen in version 7.4.7.2) — the footnote content often contains a year
// like "...năm 2018." right before the point being searched for, which
// would match \d+[.)] and cut the search range short BEFORE reaching the
// real point (making "Điểm đ"/"Điểm e" etc. unfindable, falling back to
// the Khoản position instead of the Điểm). \d{1,2} doesn't match a
// 4-digit number like "2018" (see isBoundaryOk/(?<!\d) blocking a start
// mid-number), avoiding this whole class of bug while still recognizing a
// real clause's "2." / "12." correctly.
function findNextClauseBoundary(text: string, from: number): number {
  const pattern = new RegExp(`(?<!\\d)\\d{1,2}[.)]${HEADING_TRAILING_NOISE}`, "g");
  pattern.lastIndex = Math.max(from, 0);
  const match = pattern.exec(text);
  return match ? match.index : text.length;
}

// Doesn't auto-detect the "next article" to bound the clause search —
// easy to get wrong when an article contains a cross-reference sentence
// to another article right in its content (e.g. "...per Điều 12 of this
// Law..."), which also matches the "Điều \d+" pattern like a real
// article heading. Uses a plain, wide-enough character window instead —
// a real article rarely runs longer than this threshold.
const CLAUSE_SEARCH_WINDOW_CHARS = 8000;
const POINT_SEARCH_WINDOW_CHARS = 3000;
const ARTICLE_ANCHOR_MIN_LENGTH = 20;
const ARTICLE_ANCHOR_MAX_LENGTH = 120;
// The buffer for whatever remains of the label (". " or ")" after the
// article number) sitting between the "Điều N" match and where the real
// article body starts — not a range to "search anywhere further down
// in". Deliberately narrow: making it wide (as was once tried, with a few
// thousand characters) would let the REAL article's body/heading, sitting
// FAR after a cross-reference sentence that happens to share the label,
// still fall inside the window and get wrongly accepted as a match,
// completely defeating this function's purpose of telling them apart.
const ARTICLE_HEADING_GAP_CHARS = 20;



// Extracts the body (strips the "Điều N" label + heading if any) from
// citation.content to use as an anchor string identifying the right
// match — an article's body is the part unlikely to be duplicated
// elsewhere in the text (unlike the "Điều N" label, which can repeat
// multiple times as cross-references).
function extractArticleBodyAnchor(content?: string | null): string | null {
  if (!content) return null;
  const withoutLabel = content
    .trim()
    .replace(/^(?:ĐIỀU|Điều|ARTICLE)\s+\d+[a-zA-Z]?\.?\s*/i, "");
  const anchor = withoutLabel.slice(0, ARTICLE_ANCHOR_MAX_LENGTH).trim();
  return anchor.length >= ARTICLE_ANCHOR_MIN_LENGTH ? anchor : null;
}

// Strips ALL whitespace (not just collapsing runs of it into one like
// toFlexiblePattern) before matching the anchor — the displayed PDF is
// converted by LibreOffice from the original DOCX/TXT, and extracting the
// text layer from that PDF sometimes inserts a stray space RIGHT IN THE
// MIDDLE of an accented word (e.g. "đất" -> "đ ất") depending on the
// font/engine. toFlexiblePattern is only flexible WHERE the anchor
// already had whitespace (between words), it can't rescue this case since
// this is extra whitespace inserted at a position the original anchor
// does NOT have — a literal-character regex match right after it would
// fail, always making this function fall back to matches[0] (wrong) even
// with a valid anchor. A "strip all whitespace" comparison avoids this
// entire class of bug, at the cost of a small tradeoff: an anchor that
// should legitimately be separated by real whitespace (2 different words)
// and one glued together by an extraction bug would be treated as
// equivalent — acceptable since the anchor is long enough (20-120
// characters) that this is unlikely to cause a false match to another
// passage.
function stripWhitespace(value: string): string {
  return value.toLowerCase().replace(/\s+/g, "");
}

// Among positions matching the "Điều N" label, picks the one that's the
// real article heading (the body right after it matches
// citation.content) instead of a cross-reference sentence that happens
// to contain the same label (e.g. "...as provided in Điều 1 of Resolution
// No..."). If no anchor string can be extracted or none of the positions
// match, falls back to the old behavior (take the first match) so cases
// that already work correctly aren't broken (e.g. a page viewed via a
// URL query, with no content yet).
function findBestArticleMatch(
  text: string,
  matches: { index: number; length: number }[],
  content?: string | null,
): { index: number; length: number } {
  if (matches.length <= 1) return matches[0];

  const anchor = extractArticleBodyAnchor(content);
  if (!anchor) return matches[0];

  const anchorNormalized = stripWhitespace(anchor);
  const windowLength = anchor.length + ARTICLE_HEADING_GAP_CHARS;
  for (const candidate of matches) {
    const windowStart = candidate.index + candidate.length;
    const window = text.slice(
      windowStart,
      Math.min(windowStart + windowLength, text.length),
    );
    if (stripWhitespace(window).includes(anchorNormalized)) return candidate;
  }

  return matches[0];
}

export function findCitationMatch(
  flattened: FlattenedText,
  hints: CitationHints,
): { start: number; end: number } | null {
  const { text } = flattened;

  if (hints.article) {
    const pattern = new RegExp(toFlexiblePattern(hints.article), "gi");
    const matches: { index: number; length: number }[] = [];
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text))) {
      const length = match[0].length;
      if (isBoundaryOk(text, match.index + length)) {
        matches.push({ index: match.index, length });
      }
      if (pattern.lastIndex === match.index) pattern.lastIndex += 1;
    }

    if (matches.length > 0) {
      const chosen = findBestArticleMatch(text, matches, hints.content ?? hints.q);
      let target = { start: chosen.index, end: chosen.index + chosen.length };

      // The citation points to a specific clause/point within this
      // article — narrows the scroll/highlight position down to that
      // exact clause (and point, if any) instead of always stopping at
      // the article's start like before.
      const clauseNumber = rawClauseNumber(hints.clause);
      if (clauseNumber) {
        const clauseMatch = findClauseHeading(
          text,
          clauseNumber,
          target.end,
          Math.min(target.end + CLAUSE_SEARCH_WINDOW_CHARS, text.length),
        );

        if (clauseMatch) {
          target = clauseMatch;

          const pointLetter = rawPointLetter(hints.point);
          if (pointLetter) {
            const nextClauseBoundary = findNextClauseBoundary(text, target.end);
            const pointMatch = findPointHeading(
              text,
              pointLetter,
              target.end,
              Math.min(
                nextClauseBoundary,
                target.end + POINT_SEARCH_WINDOW_CHARS,
                text.length,
              ),
            );
            if (pointMatch) target = pointMatch;
          }
        }
      }

      return target;
    }
  }

  if (hints.q) {
    const snippet = hints.q.trim().slice(0, 80);
    if (snippet) {
      const pattern = new RegExp(toFlexiblePattern(snippet), "i");
      const match = pattern.exec(text);
      if (match) {
        return { start: match.index, end: match.index + match[0].length };
      }
    }
  }

  return null;
}

// Splits a text node exactly at the match boundary then wraps that part
// in a <mark> — only needs handling within a single text node (the
// "Điều X"/"Khoản Y" label always sits fully within one continuous run
// of text), avoiding a more complex multi-node Range.
export function highlightAndScroll(
  flattened: FlattenedText,
  range: { start: number; end: number },
  options?: { scroll?: boolean },
): boolean {
  const located = locate(flattened.segments, range.start);
  if (!located) return false;

  const parent = located.node.parentNode;
  if (!parent) return false;

  let target: Text = located.node;
  if (located.localOffset > 0) {
    target = target.splitText(located.localOffset);
  }
  const matchLength = Math.min(
    range.end - range.start,
    target.data.length,
  );
  if (matchLength < target.data.length) {
    target.splitText(matchLength);
  }

  const mark = document.createElement("mark");
  mark.style.backgroundColor = "rgba(250, 204, 21, 0.45)";
  mark.style.borderRadius = "2px";
  mark.style.padding = "0 1px";
  // The browser applies its own default color (usually black) to
  // <mark> — the text inside here is drawn transparent by
  // PdfCitationViewer (an invisible text layer overlaid on the canvas,
  // only there for search/highlight), so without forcing transparent
  // here, the <mark> would show black text right on top of the same text
  // already drawn on the canvas below, looking like a double-text-layer
  // glitch.
  mark.style.color = "transparent";
  parent.replaceChild(mark, target);
  mark.appendChild(target);

  // options.scroll === false: only re-highlights, does NOT scroll — used
  // when content is re-rendered because the user actively zoomed (see
  // PdfCitationViewer), avoiding yanking the user back to the cited
  // passage every time they click +/-, even if they'd already scrolled
  // elsewhere to read.
  if (options?.scroll !== false) {
    mark.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  return true;
}

export function hasCitationHints(hints: CitationHints): boolean {
  return Boolean(hints.article || hints.q);
}
