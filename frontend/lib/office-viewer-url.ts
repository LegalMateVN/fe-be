// Builds a URL that embeds a publicly-reachable DOCX file into Microsoft's
// Office Online viewer (view.officeapps.live.com) — used instead of
// Google Docs Viewer (docs.google.com/viewer) for both admin document
// viewing (app/admin/documents/[id]/view/page.tsx) and exporting a chat
// answer to Google Docs (components/chat-interface.tsx). Switched away
// from Google's viewer because it's an unofficial, unsupported endpoint
// with no SLA, and turned out to fail inconsistently even in ways
// unrelated to our own backend (reproduced the exact same "no preview" vs
// "downloads a file named 'viewer'" inconsistency purely from Google's own
// error handling, with no dependency on what our server actually returned
// — see git history for the investigation). Microsoft's viewer is built
// specifically for Office file formats and is widely reported as more
// consistent for DOCX specifically, though it has the same fundamental
// requirement: `fileUrl` MUST be reachable from the public Internet
// (Microsoft's server fetches it, not the browser) — it will not work
// against a localhost URL, same limitation as Google's viewer had.
export function buildOfficeViewerUrl(fileUrl: string): string {
  return `https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(fileUrl)}`;
}
