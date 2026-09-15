// The Web Speech API (SpeechRecognition) — TypeScript's lib.dom.d.ts only
// has the child interfaces (SpeechRecognitionResult/-Alternative/-List),
// entirely MISSING SpeechRecognition/-Event/-ErrorEvent and the
// constructor on Window (the spec is still a draft, not yet standardized
// by TC39/WHATWG into the official lib). Only declares what's actually
// used in components/chat-interface.tsx (the mic button), doesn't try to
// declare the full spec.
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
