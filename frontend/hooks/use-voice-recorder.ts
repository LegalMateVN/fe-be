"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Mirrors MAX_VOICE_DURATION_MS on the backend: recording stops by itself.
export const MAX_VOICE_MS = 5 * 60_000;

// The first container the browser can write, in the order that plays
// everywhere: AAC in MP4 plays on iPhones and in the app as well as in
// every browser; Opus in WebM (what Chrome and Firefox fall back to) does
// not play in Safari before 18.
const PREFERRED_TYPES = [
  "audio/mp4;codecs=mp4a.40.2",
  "audio/mp4",
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
];

function pickType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return PREFERRED_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
}

export type RecorderError = "unsupported" | "denied" | "failed";

export interface RecordedClip {
  blob: Blob;
  durationMs: number;
}

// Records a voice message with MediaRecorder: start, then either stop
// (resolving the clip) or cancel (throwing it away). Only the recording;
// sending it is the chat's business.
export function useVoiceRecorder() {
  const [recording, setRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<RecorderError | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Settles the stop() call that is waiting for the last chunk.
  const settleRef = useRef<((clip: RecordedClip | null) => void) | null>(null);
  const cancelledRef = useRef(false);

  const release = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
    setRecording(false);
  }, []);

  const finish = useCallback((): Promise<RecordedClip | null> => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      release();
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      settleRef.current = resolve;
      recorder.stop();
    });
  }, [release]);

  const start = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("unsupported");
      return false;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (caught) {
      const name = (caught as DOMException | undefined)?.name;
      setError(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "failed");
      return false;
    }
    try {
      const mimeType = pickType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      cancelledRef.current = false;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const durationMs = Date.now() - startedAtRef.current;
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || mimeType || "audio/webm",
        });
        release();
        const settle = settleRef.current;
        settleRef.current = null;
        settle?.(cancelledRef.current || blob.size === 0 ? null : { blob, durationMs });
      };
      streamRef.current = stream;
      recorderRef.current = recorder;
      startedAtRef.current = Date.now();
      setElapsedMs(0);
      recorder.start(250);
      setRecording(true);
      timerRef.current = setInterval(() => {
        const elapsed = Date.now() - startedAtRef.current;
        setElapsedMs(elapsed);
        // Past the limit the backend refuses it, so stop here; the clip
        // waits for the person to send or discard it.
        if (elapsed >= MAX_VOICE_MS && recorder.state === "recording") {
          recorder.pause();
          if (timerRef.current) clearInterval(timerRef.current);
        }
      }, 200);
      return true;
    } catch (caught) {
      console.error("MediaRecorder start failed", caught);
      stream.getTracks().forEach((track) => track.stop());
      setError("failed");
      return false;
    }
  }, [release]);

  const stop = useCallback(() => finish(), [finish]);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    void finish();
  }, [finish]);

  // Leaving the room mid-recording releases the microphone.
  useEffect(
    () => () => {
      cancelledRef.current = true;
      try {
        recorderRef.current?.stop();
      } catch {
        // Already stopped.
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (timerRef.current) clearInterval(timerRef.current);
    },
    [],
  );

  return { recording, elapsedMs, error, start, stop, cancel, clearError: () => setError(null) };
}

// m:ss, for a clip's length and the recording timer.
export function formatClipDuration(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
