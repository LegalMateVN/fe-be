"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage, logStoreError } from "@/lib/api-error";
import {
  CallStartError,
  VoiceCall,
  type VideoFit,
} from "@/lib/realtime/agora-rtc";
import * as callService from "@/services/call.service";
import type { ActiveCall } from "@/types/conversation";

// Everything a call needs, minus how it looks. Only the call window
// (app/call/[slug]) uses it: that is where a call happens now, so it is
// the one place that touches a microphone. The room shows the call and
// opens the window, nothing more.
//
// The backend owns the call — who is calling, whether it was answered,
// when it stops ringing all come from the room, which refetches after a
// hint. This only carries the microphone, the camera and the buttons.
export function useCall({
  consultationSlug,
  activeCall,
  onChanged,
}: {
  consultationSlug: string | null;
  activeCall: ActiveCall | null;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const voiceRef = useRef<VoiceCall | null>(null);
  // Whether OUR microphone is in the channel. Separate from activeCall,
  // which is the call's state on the server: after a reload the call is
  // live but this tab is not in it.
  const [joined, setJoined] = useState(false);
  const [muted, setMuted] = useState(false);
  // Our camera, and whether the other side has one on. Both are optional:
  // a call is sound first, and a refused camera never ends the call.
  const [cameraOn, setCameraOn] = useState(false);
  const [remoteVideo, setRemoteVideo] = useState(false);
  // The other side's microphone is off.
  const [remoteMuted, setRemoteMuted] = useState(false);
  // The other side's picture whole (blurred around) or filling the window.
  const [remoteFit, setRemoteFit] = useState<VideoFit>("contain");
  const [busy, setBusy] = useState<"connect" | "end" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const voice = useCallback((): VoiceCall => {
    voiceRef.current ??= new VoiceCall({
      onRemoteAudio: () => undefined,
      onRemoteVideo: setRemoteVideo,
      onRemoteMuted: setRemoteMuted,
      // A consultation can outlive a token; the same request issues the
      // next one.
      onTokenExpiring: async () => {
        if (!consultationSlug) return null;
        try {
          return (await callService.joinCall(consultationSlug)).token;
        } catch (caught) {
          logStoreError("call token renew", caught);
          return null;
        }
      },
      onFailed: () => setError(t("call.failed")),
    });
    return voiceRef.current;
  }, [consultationSlug, t]);

  const leaveChannel = useCallback(async () => {
    await voiceRef.current?.stop();
    setJoined(false);
    setMuted(false);
    setCameraOn(false);
    setRemoteVideo(false);
    setRemoteMuted(false);
  }, []);

  // Leaving the room (or the page) must not leave a microphone open.
  useEffect(() => () => void voiceRef.current?.stop(), []);

  // The call ended somewhere else: the other side hung up, or the sweep
  // closed it. Our media follows the server's word.
  //
  // queueMicrotask, not a direct call: dropping the channel sets state,
  // and doing that straight from an effect body cascades renders (the
  // same pattern as the other pages).
  useEffect(() => {
    if (!activeCall && joined) queueMicrotask(() => void leaveChannel());
  }, [activeCall, joined, leaveChannel]);

  const ringing = activeCall !== null && activeCall.answeredAt === null;
  const talking = activeCall?.answeredAt ?? null;

  // Drives the ringing countdown and the in-call clock.
  useEffect(() => {
    if (!activeCall) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [activeCall]);

  const hangUp = useCallback(async () => {
    if (!consultationSlug) return;
    setBusy("end");
    await leaveChannel();
    try {
      await callService.endCall(consultationSlug);
    } catch (caught) {
      logStoreError("call end", caught);
    } finally {
      setBusy(null);
      onChanged();
    }
  }, [consultationSlug, leaveChannel, onChanged]);

  // Our own ringing gave up: the backend would close it on its next sweep
  // anyway, this just makes it prompt (and records it as the caller
  // giving up rather than a call that rang out).
  useEffect(() => {
    if (!activeCall?.mine || activeCall.answeredAt || busy) return;
    const left = new Date(activeCall.ringingUntil).getTime() - Date.now();
    const timer = setTimeout(() => void hangUp(), Math.max(0, left));
    return () => clearTimeout(timer);
  }, [activeCall, busy, hangUp]);

  // `withVideo` is what the two header buttons differ by: the camera
  // goes on as soon as we are in, so "gọi video" really starts as video.
  const connect = async (withVideo = false) => {
    if (!consultationSlug || busy) return;
    setBusy("connect");
    setError(null);
    try {
      const credential = await callService.joinCall(consultationSlug);
      await voice().start(credential);
      setJoined(true);
      if (withVideo) {
        // A refused camera must not take the call down: it is still a
        // call, just without a picture.
        try {
          await voiceRef.current?.setCameraOn(true);
          setCameraOn(true);
        } catch {
          setError(t("call.cameraDenied"));
        }
      }
      onChanged();
    } catch (caught) {
      if (caught instanceof CallStartError) {
        setError(
          t(caught.kind === "microphone" ? "call.micDenied" : "call.failed"),
        );
        // The call exists on the server but we cannot speak in it, so take
        // it down instead of leaving the other side ringing.
        setBusy(null);
        await hangUp();
        return;
      }
      logStoreError("call join", caught);
      setError(getApiErrorMessage(caught) ?? t("call.failed"));
      onChanged();
    } finally {
      setBusy(null);
    }
  };

  const toggleMute = async () => {
    const next = !muted;
    setMuted(next);
    await voiceRef.current?.setMuted(next);
  };

  // Turning the camera on can be refused on its own; the call carries on
  // with sound when it is.
  const toggleCamera = async () => {
    const next = !cameraOn;
    try {
      await voiceRef.current?.setCameraOn(next);
      setCameraOn(next);
      setError(null);
    } catch (caught) {
      setCameraOn(false);
      setError(
        caught instanceof CallStartError && caught.kind === "camera"
          ? t("call.cameraDenied")
          : t("call.failed"),
      );
    }
  };

  return {
    activeCall,
    ringing,
    talking,
    joined,
    muted,
    cameraOn,
    remoteVideo,
    remoteMuted,
    remoteFit,
    busy,
    error,
    now,
    connect,
    hangUp,
    toggleMute,
    toggleCamera,
    attachLocalVideo: (element: HTMLElement | null) =>
      voiceRef.current?.attachLocalVideo(element),
    attachRemoteVideo: (element: HTMLElement | null) =>
      voiceRef.current?.attachRemoteVideo(element),
    attachRemoteBackdrop: (element: HTMLVideoElement | null) =>
      voiceRef.current?.attachRemoteBackdrop(element),
    toggleRemoteFit: () => {
      const next = remoteFit === "contain" ? "cover" : "contain";
      setRemoteFit(next);
      voiceRef.current?.setRemoteFit(next);
    },
  };
}

export type Call = ReturnType<typeof useCall>;
