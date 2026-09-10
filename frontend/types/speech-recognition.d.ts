// Web Speech API (SpeechRecognition) — lib.dom.d.ts của TypeScript chỉ có
// sẵn các interface con (SpeechRecognitionResult/-Alternative/-List), THIẾU
// hẳn SpeechRecognition/-Event/-ErrorEvent và constructor trên Window (spec
// vẫn ở dạng nháp, chưa được TC39/WHATWG chuẩn hoá vào lib chính thức). Chỉ
// khai đúng phần dùng ở components/chat-interface.tsx (nút mic), không cố
// khai đầy đủ spec.
export {};

declare global {
  interface SpeechRecognitionErrorEvent extends Event {
    readonly error: string;
    readonly message: string;
  }

  interface SpeechRecognitionEvent extends Event {
    readonly resultIndex: number;
    readonly results: SpeechRecognitionResultList;
  }

  interface SpeechRecognition extends EventTarget {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    onresult: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => void) | null;
    onerror: ((this: SpeechRecognition, ev: SpeechRecognitionErrorEvent) => void) | null;
    onend: ((this: SpeechRecognition, ev: Event) => void) | null;
    start(): void;
    stop(): void;
    abort(): void;
  }

  interface Window {
    SpeechRecognition?: { new (): SpeechRecognition };
    webkitSpeechRecognition?: { new (): SpeechRecognition };
  }
}
