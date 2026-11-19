import { AskLink } from '../ai/ai.service';
import { ChatLink } from './schemas/chat-message.schema';

// At most this many "Xem chi tiết" cards under one answer.
export const MAX_CHAT_LINKS = 4;
const MAX_LABEL_CHARS = 60;

// Only pages of the two portals and public lawyer profiles, as a path on
// this site: the AI writes these links from tool results, and a made-up or
// outside URL must never reach the page as a trusted card.
const ALLOWED_HREF =
  /^\/(lawyer|lawyers|admin)(\/[\w\-.~%/]*)?(\?[\w\-.~%=&]*)?$/;

// The links a "staff_data" answer carries, cleaned for saving (see
// ChatMessage.links): bad ones dropped, duplicates removed, null when none.
export function toChatLinks(
  links: AskLink[] | null | undefined,
): ChatLink[] | null {
  if (!Array.isArray(links)) return null;
  const seen = new Set<string>();
  const clean: ChatLink[] = [];
  for (const link of links) {
    if (typeof link?.label !== 'string' || typeof link?.href !== 'string') {
      continue;
    }
    const label = link.label.trim().slice(0, MAX_LABEL_CHARS);
    const href = link.href.trim();
    if (
      !label ||
      !ALLOWED_HREF.test(href) ||
      href.includes('..') ||
      seen.has(href)
    ) {
      continue;
    }
    seen.add(href);
    clean.push({ label, href });
    if (clean.length === MAX_CHAT_LINKS) break;
  }
  return clean.length ? clean : null;
}
