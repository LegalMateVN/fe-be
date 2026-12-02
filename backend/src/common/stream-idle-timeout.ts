import { Readable } from 'stream';

// Ends a stream with an error once it has sent nothing for `idleMs`. The AI
// service streams an answer as SSE; if it stalls (Gemini hangs mid-answer)
// the chat would otherwise wait forever. Destroying the stream makes the
// reader's for-await throw, so the chat saves and shows its usual "AI
// unavailable" reply instead of an endless spinner.
export function destroyWhenIdle<T extends Readable>(
  stream: T,
  idleMs: number,
): T {
  let timer: NodeJS.Timeout | undefined;

  const stop = () => {
    if (timer) clearTimeout(timer);
    timer = undefined;
  };
  const arm = () => {
    stop();
    timer = setTimeout(() => {
      stream.destroy(
        new Error(`AI stream sent nothing for ${Math.round(idleMs / 1000)} s`),
      );
    }, idleMs);
  };

  stream.on('data', arm);
  stream.once('end', stop);
  stream.once('close', stop);
  stream.once('error', stop);
  arm();

  return stream;
}
