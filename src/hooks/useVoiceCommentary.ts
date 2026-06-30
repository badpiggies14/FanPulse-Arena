"use client";

import { useCallback, useRef, useState } from "react";

const RECENT_MESSAGE_MS = 30_000;
const MIN_COOLDOWN_MS = 5_000;

export function useVoiceCommentary() {
  const [enabled, setEnabled] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [rate, setRate] = useState(0.95);
  const [pitch, setPitch] = useState(1);
  const [volume, setVolume] = useState(0.9);
  const lastSpokenAtRef = useRef(0);
  const recentMessagesRef = useRef(new Map<string, number>());

  const stop = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!enabled || typeof window === "undefined") {
        return false;
      }

      if (!("speechSynthesis" in window)) {
        return false;
      }

      const message = text.trim();
      if (!message) {
        return false;
      }

      const now = Date.now();
      const lastSameMessageAt = recentMessagesRef.current.get(message) ?? 0;

      if (now - lastSameMessageAt < RECENT_MESSAGE_MS) {
        return false;
      }

      if (now - lastSpokenAtRef.current < MIN_COOLDOWN_MS) {
        return false;
      }

      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(message);
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.volume = volume;
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);

      recentMessagesRef.current.set(message, now);
      lastSpokenAtRef.current = now;
      window.speechSynthesis.speak(utterance);

      return true;
    },
    [enabled, pitch, rate, volume],
  );

  const enable = useCallback(() => {
    setEnabled(true);
  }, []);

  const disable = useCallback(() => {
    setEnabled(false);
    stop();
  }, [stop]);

  return {
    enabled,
    speaking,
    rate,
    pitch,
    volume,
    enable,
    disable,
    setEnabled,
    setRate,
    setPitch,
    setVolume,
    speak,
    stop,
  };
}
