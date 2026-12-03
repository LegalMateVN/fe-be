import { pipeline, Readable, Transform } from 'stream';

// The same stream, ended with an error once it has sent nothing for
// `idleMs`. The AI service streams an answer as SSE; if it stalls (Gemini
// hangs mid-answer) the chat would otherwise wait forever. The error makes
// the reader's for-await throw, so the chat saves and shows its usual "AI
// unavailable" reply instead of an endless spinner.
//
// Passes the data through rather than listening to it: a 'data' listener
// starts the stream flowing, and whatever arrives before the reader gets to
// it is lost. Destroying the returned stream destroys the source.
export function destroyWhenIdle(source: Readable, idleMs: number): Readable {
  let timer: NodeJS.Timeout | undefined;

  const stop = () => {
    if (timer) clearTimeout(timer);
    timer = undefined;
  };
  const arm = () => {
    stop();
    timer = setTimeout(() => {
      output.destroy(
        new Error(`AI stream sent nothing for ${Math.round(idleMs / 1000)} s`),
      );
    }, idleMs);
  };

  const output = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      arm();
      callback(null, chunk);
    },
  });
  arm();
  pipeline(source, output, stop);

  return output;
}
