import { Readable } from 'stream';

// Reads a Server-Sent Events stream (`data: <json>\n\n` format) and yields
// each event already parsed as JSON. Buffers input since one chunk from
// the socket can contain multiple events or just part of one.
// The caller names what the events are (T): this only splits and parses.
export async function* parseSseStream<T = unknown>(
  stream: Readable,
): AsyncGenerator<T> {
  let buffer = '';

  for await (const chunk of stream as AsyncIterable<Buffer | string>) {
    buffer += typeof chunk === 'string' ? chunk : chunk.toString('utf-8');

    let separatorIndex = buffer.indexOf('\n\n');
    while (separatorIndex !== -1) {
      const rawEvent = buffer.slice(0, separatorIndex);
      buffer = buffer.slice(separatorIndex + 2);

      const dataLine = rawEvent
        .split('\n')
        .find((line) => line.startsWith('data:'));

      if (dataLine) {
        const jsonText = dataLine.slice('data:'.length).trim();
        if (jsonText) {
          yield JSON.parse(jsonText) as T;
        }
      }

      separatorIndex = buffer.indexOf('\n\n');
    }
  }
}

export function formatSseEvent(payload: Record<string, any>): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}
