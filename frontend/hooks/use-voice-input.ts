"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { Locale } from "@/lib/i18n/translations";

// Dictation into a text box via the browser's built-in Web Speech API
// (Chrome: webkitSpeechRecognition — no external API or library, the
// browser does the recognition). Safari and Firefox don't fully support it
// yet, so its existence is always checked before use: a "use it if
// available" feature, not a requirement. Shared by the AI assistant's
// composer and the consultation chat's.
export type VoiceInputError = "unsupported" | "denied" | "failed";

export function useVoiceInput({
  locale,
  text,
  onText,
}: {
  locale: Locale;
  // What the box holds when the mic is turned on: kept, and what is said
  // is appended after it.
  text: string;
  onText: (next: string) => void;
}) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<VoiceInputError | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  // The "committed" portion of text (including anything typed by hand
  // before clicking the mic) — the current recognition pass's interim
  // (not-yet-isFinal) result is APPENDED to it on every result, NEVER
  // overwritten, so existing text is never lost.
  const baseTextRef = useRef("");
  // Read through refs so start() keeps one identity and a late result
  // always writes through the newest callback.
  const textRef = useRef(text);
  const onTextRef = useRef(onText);
  useEffect(() => {
    textRef.current = text;
    onTextRef.current = onText;
  });

  const stop = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    // Removes the handlers BEFORE stopping — stop() doesn't cancel
    // instantly, the browser still finishes processing the buffered audio
    // and fires further onresult/onend events afterwards. Without removing
    // them, that delayed result would land in the box even after it was
    // cleared to send the message (a bug that actually happened).
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    recognitionRef.current = null;
    setListening(false);
    try {
      recognition.stop();
    } catch (err) {
      // Already in a broken state; the state above is cleaned up anyway.
      console.error("SpeechRecognition stop failed", err);
    }
  }, []);

  const start = useCallback(() => {
    const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Ctor) {
      setError("unsupported");
      return;
    }
    // Clicking to start again while the PREVIOUS session hasn't released
    // yet makes start() throw "already started", so the old one is
    // aborted first without waiting for its onend.
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Already broken.
      }
      recognitionRef.current = null;
    }
    setError(null);
    const recognition = new Ctor();
    recognition.lang = locale === "vi" ? "vi-VN" : "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    baseTextRef.current = textRef.current
      ? `${textRef.current.trimEnd()} `
      : "";

    recognition.onresult = (event) => {
      let finalTranscript = "";
      let interimTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript += transcript;
        else interimTranscript += transcript;
      }
      if (finalTranscript) baseTextRef.current += `${finalTranscript} `;
      onTextRef.current(`${baseTextRef.current}${interimTranscript}`.trimEnd());
    };
    // "no-speech" (a pause to think) is natural, not an error: onend,
    // which always follows onerror, puts the button back by itself.
    recognition.onerror = (event) => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      setError(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "denied"
          : "failed",
      );
    };
    // Compared against this very instance: a quick restart's OLD onend can
    // arrive late and must not switch the NEW session off.
    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        setListening(false);
      }
    };
    try {
      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
    } catch (err) {
      console.error("SpeechRecognition start failed", err);
      recognitionRef.current = null;
      setListening(false);
      setError("failed");
    }
  }, [locale]);

  const toggle = useCallback(() => {
    if (recognitionRef.current) stop();
    else start();
  }, [start, stop]);

  // Leaving the page mid-dictation turns the mic off, not just the state.
  useEffect(
    () => () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Unmounting; nobody reads the state any more.
      }
    },
    [],
  );

  return { listening, error, start, stop, toggle, clearError: () => setError(null) };
}

// The translation key for each failure, the same wording both composers
// already used.
export const VOICE_INPUT_ERROR_KEY = {
  unsupported: "chat.voiceInputUnsupported",
  denied: "chat.voiceInputPermissionDenied",
  failed: "chat.voiceInputError",
} as const;
