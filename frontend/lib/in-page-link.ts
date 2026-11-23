// Whether a click follows a link to another page of this site in the same
// tab — a "Xem chi tiết" card, a link inside an answer (the usage guide's
// "[Người dùng](/admin/users)"), anything else rendered as one. A modified
// click or a link to a new tab leaves the page where it is.
//
// For a panel over the page (components/chat-widget.tsx on a phone,
// components/assistant-overlay.tsx) to get out of the way of the page the
// link opens: listening on the panel catches every kind of link at once.
// Takes React's click events and the DOM's alike (the lawyer search
// listens on the document).
type LinkClick = Pick<
  MouseEvent,
  "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "target"
>;

export function followsInPageLink(event: LinkClick): boolean {
  if (event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }
  const target = event.target;
  if (!(target instanceof Element)) return false;
  const anchor = target.closest("a[href]");
  if (!anchor || anchor.getAttribute("target") === "_blank") return false;
  const href = anchor.getAttribute("href") ?? "";
  return href.startsWith("/") && !href.startsWith("//");
}
