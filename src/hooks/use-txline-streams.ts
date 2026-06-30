"use client";

import { useEffect } from "react";
import { StreamKind } from "@/lib/arena";
import { useArenaStore } from "@/store/live-arena-store";

const streams: Array<{ kind: StreamKind; url: string }> = [
  { kind: "odds", url: "/api/txline/odds" },
  { kind: "scores", url: "/api/txline/scores" },
];

function parsePayload(data: string) {
  const parsed = JSON.parse(data);
  return typeof parsed === "object" && parsed !== null ? parsed : null;
}

export function useTxlineStreams() {
  const addOddsEvent = useArenaStore((state) => state.addOddsEvent);
  const addScoreEvent = useArenaStore((state) => state.addScoreEvent);
  const setConnectionStatus = useArenaStore(
    (state) => state.setConnectionStatus,
  );

  useEffect(() => {
    const sources = streams.map(({ kind, url }) => {
      setConnectionStatus(kind, "connecting");
      const eventSource = new EventSource(url);

      eventSource.onopen = () => {
        setConnectionStatus(kind, "connected");
      };

      eventSource.onmessage = (event) => {
        try {
          const payload = parsePayload(event.data);

          if (!payload) {
            return;
          }

          if (kind === "odds") {
            addOddsEvent(payload);
          } else {
            addScoreEvent(payload);
          }
        } catch {
          setConnectionStatus(kind, "error");
        }
      };

      eventSource.addEventListener("txline-error", () => {
        setConnectionStatus(kind, "error");
      });

      eventSource.onerror = () => {
        setConnectionStatus(kind, "reconnecting");
      };

      return { kind, eventSource };
    });

    return () => {
      sources.forEach(({ kind, eventSource }) => {
        eventSource.close();
        setConnectionStatus(kind, "idle");
      });
    };
  }, [addOddsEvent, addScoreEvent, setConnectionStatus]);
}
