// A call gets a window of its own (phase2-data-model.md §4, "Gọi điện
// trong phiên"), the way a chat app does it: the conversation carries on
// behind it, and closing the window is hanging up.
//
// Named after the conversation, so pressing call twice — or answering
// from the ringer a page later — raises the window already in use instead
// of opening a second one into the same call.
const WIDTH = 960;
const HEIGHT = 640;

export function callWindowName(conversationSlug: string): string {
  return `legalmate-call-${conversationSlug}`;
}

export function callWindowPath(
  conversationSlug: string,
  options: { video?: boolean } = {},
): string {
  return `/call/${conversationSlug}${options.video ? "?video=1" : ""}`;
}

// Must be called straight from a click: a popup opened on a timer, or
// after an await, is blocked. A blocked popup returns null, and then a
// plain tab is the next best thing — it is the same page either way.
export function openCallWindow(
  conversationSlug: string,
  options: { video?: boolean } = {},
): void {
  const url = callWindowPath(conversationSlug, options);
  const name = callWindowName(conversationSlug);
  // Centred on the screen the browser is on, not on the top-left of a
  // multi-monitor desktop.
  const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - WIDTH) / 2));
  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - HEIGHT) / 3));
  const features = `popup=1,width=${WIDTH},height=${HEIGHT},left=${left},top=${top}`;
  const opened = window.open(url, name, features) ?? window.open(url, name);
  // Already open and behind something: raising it is the whole point of
  // naming the window.
  opened?.focus();
  if (!opened) {
    // Popups refused altogether. Taking the current page there is worse
    // than a window, but it is still the call.
    window.location.href = url;
  }
}
