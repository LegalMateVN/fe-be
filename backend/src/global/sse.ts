import { Readable } from 'stream';

// Đọc 1 stream Server-Sent Events (định dạng `data: <json>\n\n`) và yield ra
// từng event đã parse JSON. Gom buffer vì 1 chunk từ socket có thể chứa
// nhiều event hoặc chỉ 1 phần của event.
export async function* parseSseStream(
  stream: Readable,
): AsyncGenerator<any> {
  let buffer = '';

  for await (const chunk of stream) {
    buffer += chunk.toString('utf-8');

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
          yield JSON.parse(jsonText);
        }
      }

      separatorIndex = buffer.indexOf('\n\n');
    }
  }
}

export function formatSseEvent(payload: Record<string, any>): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}
