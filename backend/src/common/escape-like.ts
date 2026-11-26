// Text typed into a search box is matched as text, not as a LIKE pattern:
// use with `ESCAPE '\'`.
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}
