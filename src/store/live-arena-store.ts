"use client";

import { create } from "zustand";
import {
  ArenaTimelineEvent,
  buildMarketPulse,
  ConnectionStatus,
  createPunditMessage,
  MarketPulse,
  normalizeTimestamp,
  StreamKind,
  StreamSource,
  summarizeOdds,
  summarizeScore,
  TxlineOddsPayload,
  TxlineScorePayload,
} from "@/lib/arena";

type StreamStatuses = Record<StreamKind, ConnectionStatus>;

type ArenaStore = {
  statuses: StreamStatuses;
  demoMode: boolean;
  latestOdds: TxlineOddsPayload | null;
  previousOdds: TxlineOddsPayload | null;
  latestScore: TxlineScorePayload | null;
  pulse: MarketPulse;
  timeline: ArenaTimelineEvent[];
  punditFeed: string[];
  setConnectionStatus: (stream: StreamKind, status: ConnectionStatus) => void;
  setDemoMode: (enabled: boolean) => void;
  addOddsEvent: (payload: TxlineOddsPayload, source?: StreamSource) => void;
  addScoreEvent: (payload: TxlineScorePayload, source?: StreamSource) => void;
};

const initialPulse = buildMarketPulse(null);

function timelineId(type: StreamKind, source: StreamSource, payload: unknown) {
  const messageId =
    typeof payload === "object" &&
    payload !== null &&
    "MessageId" in payload &&
    typeof payload.MessageId === "string"
      ? payload.MessageId
      : null;

  return `${source}-${type}-${messageId ?? crypto.randomUUID()}`;
}

function addUniqueTimelineEvent(
  timeline: ArenaTimelineEvent[],
  event: ArenaTimelineEvent,
) {
  const duplicateInsideCooldown = timeline.some(
    (item) =>
      item.summary === event.summary &&
      item.rawMarketType === event.rawMarketType &&
      Math.abs(event.timestamp - item.timestamp) < 8_000,
  );

  if (duplicateInsideCooldown) {
    return timeline.slice(0, 6);
  }

  const unique = [event, ...timeline].filter(
    (item, index, all) =>
      all.findIndex(
        (candidate) =>
          candidate.summary === item.summary &&
          candidate.rawMarketType === item.rawMarketType,
      ) === index,
  );

  return unique.slice(0, 6);
}

export const useArenaStore = create<ArenaStore>((set) => ({
  statuses: {
    odds: "idle",
    scores: "idle",
  },
  demoMode: false,
  latestOdds: null,
  previousOdds: null,
  latestScore: null,
  pulse: initialPulse,
  timeline: [],
  punditFeed: [
    "Waiting for verified sports data to shape the first fan pulse.",
  ],
  setConnectionStatus: (stream, status) =>
    set((state) => ({
      statuses: {
        ...state.statuses,
        [stream]: status,
      },
    })),
  setDemoMode: (enabled) => set({ demoMode: enabled }),
  addOddsEvent: (payload, source = "live") =>
    set((state) => {
      const pulse = buildMarketPulse(payload, state.latestOdds);
      const punditMessage = createPunditMessage(
        payload,
        pulse,
        state.latestOdds,
      );
      const timestamp = normalizeTimestamp(payload.Ts);
      const event: ArenaTimelineEvent = {
        id: timelineId("odds", source, payload),
        type: "odds",
        source,
        fixtureId: payload.FixtureId,
        timestamp,
        summary: summarizeOdds(payload, pulse),
        rawMarketType: payload.SuperOddsType,
      };

      return {
        previousOdds: state.latestOdds,
        latestOdds: payload,
        pulse,
        timeline: addUniqueTimelineEvent(state.timeline, event),
        punditFeed: [punditMessage, ...state.punditFeed].slice(0, 7),
      };
    }),
  addScoreEvent: (payload, source = "live") =>
    set((state) => {
      const timestamp = normalizeTimestamp(payload.Ts);
      const event: ArenaTimelineEvent = {
        id: timelineId("scores", source, payload),
        type: "scores",
        source,
        fixtureId: payload.FixtureId,
        timestamp,
        summary: summarizeScore(payload),
      };

      return {
        latestScore: payload,
        timeline: addUniqueTimelineEvent(state.timeline, event),
      };
    }),
}));
