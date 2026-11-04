// A word between the call window and the pages that opened it.
//
// The call lives in its own window, so the room behind it only learns a
// call started (or ended) by asking the backend again — and nobody rings
// a person about their own call, so without this the room would sit on
// its old answer until the next poll, still offering a call button while
// one is already running. The window says "ask again" and every other
// tab of this site does.
//
// It carries no data for the same reason an Agora hint carries none: the
// backend stays the one source of what is true.
const CHANNEL = "legalmate-call";

export function announceCallChanged(): void {
  if (typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(CHANNEL);
    channel.postMessage("changed");
    channel.close();
  } catch {
    // An unsupported or blocked channel only costs a poll interval.
  }
}

// Returns the unsubscribe. A posting context never hears itself, so the
// call window can both announce and listen.
export function listenForCallChanges(handler: () => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => undefined;
  try {
    const channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = () => handler();
    return () => channel.close();
  } catch {
    return () => undefined;
  }
}
