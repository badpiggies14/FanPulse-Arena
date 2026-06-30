"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowDown,
  Bot,
  CalendarClock,
  ChevronDown,
  Clock3,
  Gauge,
  Play,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Waves,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CountryFlag } from "@/components/CountryFlag";
import { HeroVideoBackground } from "@/components/HeroVideoBackground";
import {
  CommentaryFrequency,
  SoundControl,
} from "@/components/SoundControl";
import {
  formatTimestamp,
  getMarketSignalKind,
  getProbabilityOptions,
  getPulseStage,
  humanizeMarketSignal,
  normalizeTimestamp,
  ProbabilityOption,
  TxlineOddsPayload,
  TxlineScorePayload,
} from "@/lib/arena";
import {
  demoFixtures,
  FixtureInfo,
  formatKickoffLocal,
  formatKickoffUtc,
  getCountdownLabel,
  getDisplayFixture,
  getFixtureStatus,
} from "@/lib/fixtures";
import { useDemoReplay } from "@/hooks/use-demo-replay";
import { useTxlineFixtures } from "@/hooks/useTxlineFixtures";
import { useTxlineStreams } from "@/hooks/use-txline-streams";
import { useVoiceCommentary } from "@/hooks/useVoiceCommentary";
import {
  playPulseSound,
  playSoftTick,
  playSurgeSound,
  setSoundEffectsEnabled,
} from "@/lib/sound-effects";
import { useArenaStore } from "@/store/live-arena-store";

const panelClass =
  "rounded-[8px] border border-white/10 bg-white/[0.075] shadow-[0_18px_80px_rgba(0,0,0,0.34)] backdrop-blur-xl";

const statusLabel = {
  idle: "Waiting",
  connecting: "Waiting",
  connected: "Connected",
  reconnecting: "Waiting",
  error: "Error",
};

const demoPath = [
  "Turn on Demo Replay Mode",
  "Watch the pitch glow as momentum changes",
  "Listen to voice commentary",
  "Check API status",
  "Open technical proof for raw TxLINE events",
];

const audiences = [
  {
    title: "Matchday fans",
    body: "Understand momentum without reading complex odds.",
  },
  {
    title: "Watch-party streamers",
    body: "Get match-signal talking points while the room is active.",
  },
  {
    title: "Football communities",
    body: "Discuss turning points together in real time.",
  },
  {
    title: "Sports creators",
    body: "Turn match moments into recap clips and posts.",
  },
];

function statusTone(status: keyof typeof statusLabel) {
  if (status === "connected") {
    return "bg-emerald-300";
  }

  if (status === "error") {
    return "bg-rose-300";
  }

  return "bg-amber-300";
}

function safeTime(ts?: number) {
  return ts ? formatTimestamp(normalizeTimestamp(ts)) : "Waiting";
}

function isValidPressure(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function hasResolvedTeams(fixture: FixtureInfo) {
  const blocked = [
    "participant names loading",
    "unknown txline fixture",
    "waiting for team metadata",
    "home side",
    "away side",
  ];
  const home = fixture.Participant1?.trim().toLowerCase();
  const away = fixture.Participant2?.trim().toLowerCase();

  return Boolean(home && away && !blocked.includes(home) && !blocked.includes(away));
}

function getReadableFixtureTitle(fixture: FixtureInfo) {
  if (!hasResolvedTeams(fixture)) {
    return {
      title: "TxLINE fixture detected",
      subtitle: "Team names loading from fixture metadata",
    };
  }

  return {
    title: `${fixture.Participant1} vs ${fixture.Participant2}`,
    subtitle: `${fixture.stage} · ${formatKickoffUtc(fixture.StartTime)}`,
  };
}

function getMatchStatusLabel({
  demoMode,
  latestOdds,
  fixture,
}: {
  demoMode: boolean;
  latestOdds: TxlineOddsPayload | null;
  fixture: FixtureInfo;
}) {
  if (demoMode) {
    return "Demo Replay";
  }

  if (!hasResolvedTeams(fixture) && latestOdds?.FixtureId === fixture.FixtureId) {
    return "Fixture Metadata Loading";
  }

  if (latestOdds?.FixtureId === fixture.FixtureId && latestOdds.InRunning === true) {
    return "Live Now";
  }

  if (latestOdds?.FixtureId === fixture.FixtureId && latestOdds.InRunning === false) {
    return "Market Data Active / Not Live Play";
  }

  return "Waiting for Signal";
}

function ScoreLine({
  score,
  fixture,
}: {
  score: TxlineScorePayload | null;
  fixture: FixtureInfo;
}) {
  if (!score || score.FixtureId !== fixture.FixtureId) {
    return <span>No live score update right now</span>;
  }

  const home = readScoreNumber(score, ["HomeScore", "homeScore", "Home"]);
  const away = readScoreNumber(score, ["AwayScore", "awayScore", "Away"]);

  if (home === null || away === null) {
    return <span>Score waiting from TxLINE</span>;
  }

  return (
    <span className="flex flex-wrap items-center gap-2">
      <CountryFlag teamName={fixture.Participant1} size="sm" />
      <span>{fixture.Participant1}</span>
      <span>{home}</span>
      <span>-</span>
      <span>{away}</span>
      <span>{fixture.Participant2}</span>
      <CountryFlag teamName={fixture.Participant2} size="sm" />
    </span>
  );
}

function readScoreNumber(
  score: TxlineScorePayload | null,
  keys: string[],
): number | null {
  if (!score) {
    return null;
  }

  for (const key of keys) {
    const value = score[key];

    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }

    if (typeof value === "string") {
      const parsed = Number.parseFloat(value);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }

  return null;
}

function readScoreText(score: TxlineScorePayload | null, keys: string[]) {
  if (!score) {
    return null;
  }

  for (const key of keys) {
    const value = score[key];

    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }

  return null;
}

function hasActiveScoreSignal(score: TxlineScorePayload | null) {
  const clock = readScoreText(score, [
    "Clock",
    "MatchTime",
    "Time",
    "GameClock",
  ]);
  const state = readScoreText(score, [
    "GameState",
    "Status",
    "State",
    "Period",
    "EventType",
  ]);

  if (clock && !/final|ended|complete|full/i.test(clock)) {
    return true;
  }

  return Boolean(
    state && /running|active|half|period|minute|tempo|pressure/i.test(state),
  );
}

function fixtureInWindow(fixture: FixtureInfo, now = Date.now()) {
  const kickoff = new Date(fixture.StartTime).getTime();
  const matchWindowMs = 2.25 * 60 * 60 * 1000;

  return now >= kickoff && now <= kickoff + matchWindowMs;
}

type RoomState = {
  badge:
    | "Demo Replay"
    | "LIVE NOW"
    | "Live signal detected"
    | "Fixture metadata loading"
    | "Market data active"
    | "No live match right now";
  text: string;
  pitchMode: "demo" | "live" | "market" | "idle";
  dataSource: "Demo Replay" | "TxLINE connected";
};

function getRoomState({
  demoMode,
  latestOdds,
  latestScore,
  fixture,
}: {
  demoMode: boolean;
  latestOdds: TxlineOddsPayload | null;
  latestScore: TxlineScorePayload | null;
  fixture: FixtureInfo;
}): RoomState {
  if (demoMode) {
    return {
      badge: "Demo Replay",
      text: "Demo momentum replay. Simulated TxLINE-like events are running so judges can see the match-room experience when no live match is active.",
      pitchMode: "demo",
      dataSource: "Demo Replay",
    };
  }

  const selectedScoreActive =
    latestScore?.FixtureId === fixture.FixtureId && hasActiveScoreSignal(latestScore);
  const namesResolved = hasResolvedTeams(fixture);

  if (!namesResolved && latestOdds?.FixtureId === fixture.FixtureId) {
    return {
      badge:
        latestOdds.InRunning === true
          ? "Live signal detected"
          : "Fixture metadata loading",
      text:
        latestOdds.InRunning === true
          ? "TxLINE signal detected. Team names are still loading from fixture metadata."
          : "Fixture metadata loading. FanPulse is waiting for team names before showing the match room as live play.",
      pitchMode: "idle",
      dataSource: "TxLINE connected",
    };
  }

  if (namesResolved && (latestOdds?.InRunning === true || selectedScoreActive)) {
    return {
      badge: "LIVE NOW",
      text: "In-running TxLINE match signal detected.",
      pitchMode: "live",
      dataSource: "TxLINE connected",
    };
  }

  if (
    latestOdds?.FixtureId === fixture.FixtureId &&
    latestOdds.InRunning === false
  ) {
    return {
      badge: "Market data active",
      text: "Pre-match market signal detected. This fixture is not currently marked as in-running.",
      pitchMode: "market",
      dataSource: "TxLINE connected",
    };
  }

  if (fixtureInWindow(fixture)) {
    return {
      badge: "No live match right now",
      text: "FanPulse is connected to TxLINE and waiting for a live match signal.",
      pitchMode: "idle",
      dataSource: "TxLINE connected",
    };
  }

  return {
    badge: "No live match right now",
    text: "FanPulse is connected to TxLINE and waiting for a live match signal.",
    pitchMode: "idle",
    dataSource: "TxLINE connected",
  };
}

function pressureSide(options: ProbabilityOption[]) {
  const leader = options.reduce((best, option) =>
    option.pct > best.pct ? option : best,
  );

  if (leader.index === 0) {
    return "home";
  }

  if (leader.index === 1) {
    return "draw";
  }

  return "away";
}

function movementFor(option: ProbabilityOption, previous?: ProbabilityOption) {
  if (!previous) {
    return "stable";
  }

  const delta = option.pct - previous.pct;

  if (delta > 0.2) {
    return "rising";
  }

  if (delta < -0.2) {
    return "falling";
  }

  return "stable";
}

function strongestOption(options: ProbabilityOption[]) {
  if (options.length === 0) {
    return null;
  }

  const leader = options.reduce((best, option) =>
    option.pct > best.pct ? option : best,
  );

  return isValidPressure(leader.pct) ? leader : null;
}

function storyFor(options: ProbabilityOption[], odds: TxlineOddsPayload | null) {
  const allowLiveDrama = odds?.InRunning === true;
  const leader = strongestOption(options);
  const market = humanizeMarketSignal(odds?.SuperOddsType);
  const marketKind = getMarketSignalKind(odds?.SuperOddsType);

  if (odds?.InRunning === false) {
    const headline =
      marketKind === "overUnder"
        ? "Goal expectation moved"
        : "Pre-match market signal detected";

    return {
      leader: marketKind === "overUnder" ? "Goal expectation" : "TxLINE market",
      headline,
      explanation:
        "Pre-match market signal detected. This fixture is not currently marked as in-running. FanPulse is showing market movement, not live play.",
      changed:
        marketKind === "overUnder"
          ? "Goal expectation moved"
          : "Pre-match market signal detected",
      watch: "Not live play. Waiting for a confirmed in-running signal.",
    };
  }

  if (!leader) {
    return {
      leader: "No market",
      headline: "Waiting for stronger TxLINE signal",
      explanation:
        "FanPulse is connected to TxLINE, but this market has not produced a strong readable pressure signal yet.",
      changed: market,
      watch: "Live data connected. Waiting for a stronger match signal.",
    };
  }

  if (marketKind === "overUnder") {
    return {
      leader: "Goal expectation",
      headline:
        allowLiveDrama && leader.pct >= 60
          ? "Surge detected"
          : "Goal expectation moved",
      explanation:
        "The goals market shifted. FanPulse detected a scoring expectation change.",
      changed: "Goal expectation moved",
      watch: "Watch whether the match tempo turns into a scoring chance.",
    };
  }

  if (marketKind === "asianHandicap") {
    return {
      leader: "Goal handicap",
      headline:
        allowLiveDrama && leader.pct >= 60
          ? "Surge detected"
          : "Goal handicap market shifted",
      explanation: "The goal handicap signal changed.",
      changed: "Goal handicap market shifted",
      watch: "Watch for another pressure-line move from TxLINE.",
    };
  }

  if (marketKind === "unknown") {
    return {
      leader: "TxLINE market",
      headline: "A new TxLINE market signal arrived",
      explanation:
        "FanPulse is reading the stream, but this signal is not mapped to a fan pressure story yet.",
      changed: market,
      watch: "Watch for the next readable pressure swing.",
    };
  }

  const name = leader.label;
  const headline =
    allowLiveDrama && leader.pct >= 60
      ? "Surge detected"
      : leader.index === 1
        ? "Draw pressure is building"
        : `${name} pressure is building`;
  const momentum =
    leader.index === 1
      ? "the match is moving into a control zone"
      : `${name} momentum is building`;

  return {
    leader: name,
    headline,
    explanation: `TxLINE odds movement shows ${name} carrying ${leader.pct.toFixed(
      1,
    )}% implied pressure. FanPulse reads this as ${momentum}.`,
    changed: market,
    watch:
      getPulseStage(leader.pct) === "Surge"
        ? "Watch for the next attacking phase or another pressure swing."
        : "Watch which side turns pressure into the next match moment.",
  };
}

function demoStoryFor(options: ProbabilityOption[]) {
  const leader = strongestOption(options);

  if (!leader) {
    return {
      leader: "Demo replay",
      headline: "Demo momentum replay",
      explanation:
        "Simulated TxLINE-like events are running so judges can see the match-room experience when no live match is active.",
      changed: "Goal expectation moved",
      watch: "Watch the pitch glow, pressure cards, ticker, and voice commentary.",
    };
  }

  const changed =
    leader.label === "Draw"
      ? "Draw zone heating up"
      : leader.index === 0
        ? `${leader.label} pressure building`
        : `${leader.label} response detected`;

  return {
    leader: leader.label,
    headline: "Demo momentum replay",
    explanation:
      "Simulated TxLINE-like events are running so judges can see the match-room experience when no live match is active.",
    changed,
    watch: "Watch the pitch glow, pressure cards, ticker, and voice commentary.",
  };
}

function punditMessageFor(
  options: ProbabilityOption[],
  previousOptions: ProbabilityOption[],
  marketType?: string | null,
) {
  const leader = strongestOption(options);
  const marketKind = getMarketSignalKind(marketType);

  if (!leader) {
    return "Waiting for stronger TxLINE signal.";
  }

  if (marketKind === "overUnder") {
    return "The goals market shifted. FanPulse detected a scoring expectation change.";
  }

  if (marketKind === "asianHandicap") {
    return "Goal handicap market shifted. The goal handicap signal changed.";
  }

  if (marketKind === "unknown") {
    return "A new TxLINE market signal arrived.";
  }

  const previous = previousOptions.find((option) => option.index === leader.index);
  const movement = movementFor(leader, previous);

  if (leader.label === "Draw") {
    return movement === "rising"
      ? `Draw pressure is building at ${leader.pct.toFixed(1)}%. The match is tightening in the control zone.`
      : `Draw pressure is holding at ${leader.pct.toFixed(1)}%. FanPulse is watching for the next swing.`;
  }

  if (movement === "falling") {
    return `${leader.label} pressure is easing but still leads this market at ${leader.pct.toFixed(1)}%.`;
  }

  if (movement === "stable") {
    return `${leader.label} pressure is stable at ${leader.pct.toFixed(1)}%. The match rhythm is holding.`;
  }

  return `${leader.label} pressure is building at ${leader.pct.toFixed(1)}%. FanPulse reads this as momentum building.`;
}

function frequencyGapMs(frequency: CommentaryFrequency) {
  if (frequency === "low") {
    return 15_000;
  }

  if (frequency === "high") {
    return 5_000;
  }

  return 9_000;
}

function spokenLineFor({
  leader,
  stage,
  demoMode,
  marketType,
  inRunning,
}: {
  leader: ProbabilityOption;
  stage: string;
  demoMode: boolean;
  marketType?: string | null;
  inRunning?: boolean;
}) {
  if (!isValidPressure(leader.pct)) {
    return "Waiting for stronger TxLINE signal.";
  }

  const marketKind = getMarketSignalKind(marketType);

  if (!demoMode && inRunning === false) {
    return marketKind === "overUnder"
      ? "Goal expectation moved."
      : "Pre-match market signal detected.";
  }

  if (marketKind === "overUnder") {
    return "Goal expectation moved.";
  }

  if (marketKind === "asianHandicap") {
    return "Goal handicap market shifted.";
  }

  if (marketKind === "unknown") {
    return "A new TxLINE market signal arrived.";
  }

  if (demoMode) {
    if (stage === "Surge") {
      return "Surge detected. The match story just changed.";
    }

    if (leader.label === "Draw") {
      return "The draw zone is heating up.";
    }

    if (leader.index === 0) {
      return `${leader.label} pressure is building on the left side.`;
    }

    return `${leader.label} responds. The pressure is shifting.`;
  }

  if (stage === "Surge") {
    return `${leader.label} has entered surge mode.`;
  }

  if (leader.label === "Draw") {
    return "Draw pressure is growing.";
  }

  return `${leader.label} pressure is building.`;
}

function fanTickerSummary(
  event: { summary: string; rawMarketType?: string; fixtureId?: number },
  selectedFixtureId?: number | null,
) {
  if (
    selectedFixtureId &&
    event.fixtureId &&
    event.fixtureId !== selectedFixtureId
  ) {
    return "TxLINE signal received for another fixture";
  }

  const summary = event.summary.toLowerCase();
  const marketKind = getMarketSignalKind(event.rawMarketType);

  if (summary.includes("waiting") || summary.includes("stronger")) {
    return "Stronger signal waiting";
  }

  if (summary.includes("pre-match")) {
    return "Pre-match market signal received";
  }

  if (marketKind === "overUnder") {
    return "Goal expectation moved";
  }

  if (marketKind === "asianHandicap") {
    return "Goal handicap market shifted";
  }

  if (summary.includes("score stream")) {
    return "No live score update right now";
  }

  if (summary.includes("goal")) {
    return "Goal expectation moved";
  }

  if (summary.includes("draw")) {
    return "Draw pressure changed";
  }

  if (summary.includes("easing") || summary.includes("cooled")) {
    return "Match pressure signal changed";
  }

  if (summary.includes("building") || summary.includes("shifted")) {
    return "Match pressure signal changed";
  }

  if (event.rawMarketType) {
    return "New TxLINE odds update received";
  }

  return "Data synced from TxLINE";
}

function MatchCarousel({
  fixtures,
  activeFixtureId,
  activeInRunning,
  demoMode,
  scheduleSource,
  loading,
  onOpen,
}: {
  fixtures: FixtureInfo[];
  activeFixtureId?: number;
  activeInRunning?: boolean;
  demoMode: boolean;
  scheduleSource: "txline" | "fallback";
  loading: boolean;
  onOpen: (fixtureId: number) => void;
}) {
  const sourceBadge =
    scheduleSource === "txline"
      ? "Fixture names resolved from TxLINE schedule"
      : "Using fallback schedule";
  const sortedFixtures = useMemo(
    () =>
      [...fixtures].sort((a, b) => {
        if (a.FixtureId === activeFixtureId) {
          return -1;
        }

        if (b.FixtureId === activeFixtureId) {
          return 1;
        }

        return (
          new Date(a.StartTime).getTime() - new Date(b.StartTime).getTime()
        );
      }),
    [activeFixtureId, fixtures],
  );

  return (
    <section className="relative mx-auto w-full max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-black text-white sm:text-3xl">
            Match Schedule
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Choose a match room or let FanPulse auto-detect the active TxLINE
            fixture.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-[8px] border border-white/10 bg-white/[0.075] px-3 py-2 text-xs font-black text-cyan-100">
          <CalendarClock className="size-4" aria-hidden />
          {loading ? "Loading schedule" : sourceBadge}
        </div>
      </div>
      <div className="schedule-scroll -mx-4 flex scroll-px-4 gap-4 overflow-x-auto px-4 pb-3">
        {sortedFixtures.map((fixture) => {
          const isActiveFixture = fixture.FixtureId === activeFixtureId;
          const resolved = hasResolvedTeams(fixture);
          const readable = getReadableFixtureTitle(fixture);
          const status = demoMode
            ? "Demo"
            : isActiveFixture && !resolved
              ? "Fixture metadata loading"
            : isActiveFixture && activeInRunning === true
              ? "LIVE NOW"
              : isActiveFixture && activeInRunning === false
                ? "Data active"
                : getFixtureStatus(fixture, undefined);
          const active = isActiveFixture;
          const countdown =
            status === "LIVE NOW"
              ? "In-running TxLINE match signal detected"
              : status === "Fixture metadata loading"
                ? "Waiting for team metadata"
              : status === "Data active"
                ? "Market data active / Not live play"
                : status === "Demo"
                ? "Simulated review data"
                : getCountdownLabel(
                    fixture,
                    isActiveFixture && activeInRunning !== undefined
                      ? activeFixtureId
                      : undefined,
                  );

          return (
            <article
              key={fixture.FixtureId}
              className={`min-w-[285px] rounded-[8px] border p-4 backdrop-blur-xl ${
                active
                  ? "border-emerald-300/60 bg-emerald-300/14 shadow-[0_0_34px_rgba(52,211,153,0.18)]"
                  : "border-white/10 bg-white/[0.075]"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <p
                  className={`rounded-[6px] px-2 py-1 text-xs font-black ${
                    active
                      ? "bg-emerald-300 text-slate-950"
                      : "bg-white/10 text-slate-200"
                  }`}
                >
                  {status}
                </p>
              </div>
              {resolved ? (
                <div className="mt-5 space-y-3">
                  <h3 className="flex items-center gap-3 text-xl font-black text-white">
                    <CountryFlag teamName={fixture.Participant1} size="md" />
                    <span className="truncate">{fixture.Participant1}</span>
                  </h3>
                  <p className="pl-11 text-sm font-semibold text-cyan-100">vs</p>
                  <h3 className="flex items-center gap-3 text-xl font-black text-white">
                    <CountryFlag teamName={fixture.Participant2} size="md" />
                    <span className="truncate">{fixture.Participant2}</span>
                  </h3>
                </div>
              ) : (
                <div className="mt-5 rounded-[8px] border border-amber-300/20 bg-amber-300/10 p-3">
                  <h3 className="text-xl font-black text-white">
                    Unknown TxLINE fixture
                  </h3>
                  <p className="mt-2 text-xs font-bold text-amber-100">
                    Fixture ID: {fixture.FixtureId}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-300">
                    {readable.subtitle}
                  </p>
                </div>
              )}
              <p className="mt-4 text-sm font-black text-white">
                {formatKickoffLocal(fixture.StartTime)}
              </p>
              <p className="mt-1 text-xs font-bold text-emerald-100">
                {countdown}
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-400">
                {formatKickoffUtc(fixture.StartTime)}
              </p>
              <p className="mt-3 text-xs font-semibold text-slate-300">
                {fixture.Competition ?? fixture.stage}
              </p>
              <button
                type="button"
                onClick={() => onOpen(fixture.FixtureId)}
                className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-[8px] border border-white/10 bg-white/10 px-3 text-sm font-bold text-white transition hover:bg-white/16"
              >
                Open Match Room
                <Play className="size-4" aria-hidden />
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function JudgeDemoPath({ onStartDemo }: { onStartDemo: () => void }) {
  return (
    <section className="relative mx-auto w-full max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
      <div className={`${panelClass} p-5 sm:p-6`}>
        <div className="flex items-center gap-2">
          <Clock3 className="size-5 text-amber-200" aria-hidden />
          <h2 className="text-2xl font-black text-white">Judge Demo Path</h2>
        </div>
        <p className="mt-2 text-sm font-semibold text-amber-50">
          Use Demo Replay Mode when no match is live during review.
        </p>
        <button
          type="button"
          onClick={onStartDemo}
          className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] bg-gradient-to-r from-amber-200 to-emerald-300 px-4 text-sm font-black text-slate-950 transition hover:scale-[1.01]"
        >
          Start Demo Replay
          <ArrowDown className="size-4" aria-hidden />
        </button>
        <div className="mt-5 grid gap-3 md:grid-cols-5">
          {demoPath.map((step, index) => (
            <div
              key={step}
              className="rounded-[8px] border border-white/10 bg-black/24 p-4"
            >
              <p className="text-xs font-black text-amber-100">{index + 1}</p>
              <p className="mt-2 text-sm font-semibold leading-6 text-white">
                {step}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function DemoToggle() {
  const demoMode = useArenaStore((state) => state.demoMode);
  const setDemoMode = useArenaStore((state) => state.setDemoMode);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={demoMode}
      onClick={() => setDemoMode(!demoMode)}
      className={`inline-flex min-h-12 items-center justify-between gap-4 rounded-[8px] border px-4 py-3 text-left transition ${
        demoMode
          ? "border-amber-300/50 bg-amber-300/14 text-amber-50"
          : "border-white/10 bg-white/[0.075] text-white hover:bg-white/[0.12]"
      }`}
    >
      <span>
        <span className="block text-sm font-black">Demo Replay Mode</span>
        <span className="block text-xs text-slate-300">
          {demoMode ? "Cinematic demo active" : "Use simulated review data"}
        </span>
      </span>
      <span className="relative h-7 w-12 rounded-full bg-black/40">
        <span
          className={`absolute top-1 size-5 rounded-full bg-white transition ${
            demoMode ? "left-6" : "left-1"
          }`}
        />
      </span>
    </button>
  );
}

function AnimatedPitch({
  fixture,
  options,
  mode,
}: {
  fixture: FixtureInfo;
  options: ProbabilityOption[];
  mode: RoomState["pitchMode"];
}) {
  const side = pressureSide(options);
  const pressureReady = Boolean(strongestOption(options));
  const activeMotion = pressureReady && (mode === "live" || mode === "demo");
  const marketMotion = pressureReady && mode === "market";
  const leftActive = activeMotion && side === "home";
  const centerActive = activeMotion && side === "draw";
  const rightActive = activeMotion && side === "away";
  const pitchStatus =
    !pressureReady
      ? "Waiting for signal"
      : mode === "demo"
      ? "Demo Replay Mode"
      : mode === "live"
        ? "Live pressure signal"
        : mode === "market"
          ? "Pre-match / market signal"
          : "Waiting for live match signal";

  return (
    <section className={`${panelClass} overflow-hidden p-4 sm:p-5`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-xl font-black text-white">
            Match signal pitch
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Left is {fixture.Participant1}, center is Draw, right is{" "}
            {fixture.Participant2}.
          </p>
          <p className="mt-2 text-xs font-black uppercase text-amber-100">
            {pitchStatus}
          </p>
        </div>
        <Trophy className="size-6 text-amber-200" aria-hidden />
      </div>
      <div className="relative aspect-[1.42] overflow-hidden rounded-[8px] border border-emerald-200/20 bg-[#062018] shadow-[inset_0_0_60px_rgba(16,185,129,0.18)]">
        <div className="absolute inset-4 rounded-[8px] border border-white/28" />
        <div className="absolute left-1/2 top-4 h-[calc(100%-2rem)] w-px bg-white/28" />
        <div className="absolute left-1/2 top-1/2 size-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/28" />
        <div className="absolute left-4 top-1/2 h-28 w-12 -translate-y-1/2 border border-l-0 border-white/24" />
        <div className="absolute right-4 top-1/2 h-28 w-12 -translate-y-1/2 border border-r-0 border-white/24" />

        <PitchGlow
          active={leftActive}
          subtle={marketMotion && side === "home"}
          side="left"
          color="bg-emerald-300"
        />
        <PitchGlow
          active={centerActive}
          subtle={marketMotion && side === "draw"}
          side="center"
          color="bg-cyan-300"
        />
        <PitchGlow
          active={rightActive}
          subtle={marketMotion && side === "away"}
          side="right"
          color="bg-fuchsia-300"
        />
        {mode !== "idle" ? (
          <>
            <motion.div
              className={`absolute top-1/2 size-5 -translate-y-1/2 rounded-full border border-white/50 bg-white shadow-[0_0_28px_rgba(255,255,255,0.8)] ${
                side === "home"
                  ? "left-[25%]"
                  : side === "away"
                    ? "left-[73%]"
                    : "left-[49%]"
              }`}
              animate={
                activeMotion ? { scale: [1, 1.18, 1] } : { scale: [1, 1.06, 1] }
              }
              transition={{ duration: activeMotion ? 1.2 : 2.4, repeat: Infinity }}
            />
            <motion.div
              className="absolute left-1/2 top-1/2 h-1 w-24 origin-left rounded-full bg-gradient-to-r from-white/80 to-transparent"
              animate={{
                rotate: side === "home" ? 180 : side === "away" ? 0 : 90,
              }}
              transition={{ type: "spring", stiffness: 90, damping: 18 }}
            />
          </>
        ) : (
          <div className="absolute left-1/2 top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/30 bg-white/50" />
        )}
        <div className="absolute inset-x-4 bottom-4 grid grid-cols-3 gap-2">
          <PitchLabel
            active={leftActive}
            label={fixture.Participant1}
            role="Home pressure"
          />
          <PitchLabel active={centerActive} label="Control zone" />
          <PitchLabel
            active={rightActive}
            label={fixture.Participant2}
            role="Away pressure"
          />
        </div>
      </div>
    </section>
  );
}

function PitchGlow({
  active,
  subtle,
  side,
  color,
}: {
  active: boolean;
  subtle?: boolean;
  side: "left" | "center" | "right";
  color: string;
}) {
  const position =
    side === "left"
      ? "left-0"
      : side === "right"
        ? "right-0"
        : "left-1/3";

  return (
    <motion.div
      className={`absolute inset-y-0 ${position} ${
        side === "center" ? "w-1/3" : "w-1/2"
      } ${color} blur-[1px]`}
      animate={{
        opacity: active
          ? [0.28, 0.68, 0.28]
          : subtle
            ? [0.08, 0.18, 0.08]
            : 0.045,
      }}
      transition={{ duration: active ? 1.6 : 2.8, repeat: active || subtle ? Infinity : 0 }}
    />
  );
}

function PitchLabel({
  label,
  active,
  role,
}: {
  label: string;
  active: boolean;
  role?: string;
}) {
  return (
    <div
      className={`truncate rounded-[8px] border px-2 py-2 text-center text-xs font-black ${
        active
          ? "border-white/40 bg-white/22 text-white"
          : "border-white/10 bg-black/24 text-slate-300"
      }`}
    >
      <span className="flex items-center justify-center gap-1">
        {label !== "Control zone" ? (
          <CountryFlag teamName={label} size="sm" />
        ) : null}
        <span className="truncate">{label}</span>
      </span>
      <span className="mt-1 block truncate text-[10px] uppercase text-slate-300">
        {role ?? "Control zone"}
      </span>
    </div>
  );
}

function MatchStoryCard({
  story,
}: {
  story: ReturnType<typeof storyFor>;
}) {
  const storyTeam =
    story.leader !== "Draw" &&
    !story.leader.toLowerCase().includes("no market") &&
    !story.leader.toLowerCase().includes("goal") &&
    !story.leader.toLowerCase().includes("txline")
      ? story.leader
      : null;

  return (
    <section className={`${panelClass} relative overflow-hidden p-5 sm:p-6`}>
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-300 via-cyan-300 to-fuchsia-300" />
      <div className="flex items-center gap-2 text-emerald-100">
        <Sparkles className="size-5" aria-hidden />
        <p className="text-sm font-black uppercase">Big Match Story</p>
      </div>
      <h3 className="mt-4 flex items-center gap-3 text-3xl font-black leading-tight text-white sm:text-4xl">
        {storyTeam ? <CountryFlag teamName={storyTeam} size="lg" /> : null}
        <span>{story.headline}</span>
      </h3>
      <p className="mt-4 text-base font-semibold leading-7 text-slate-100">
        {story.explanation}
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-[8px] border border-white/10 bg-black/24 p-4">
          <p className="text-xs font-semibold text-slate-400">What changed</p>
          <p className="mt-2 text-base font-black text-white">
            {story.changed}
          </p>
        </div>
        <div className="rounded-[8px] border border-white/10 bg-black/24 p-4">
          <p className="text-xs font-semibold text-slate-400">
            What fans should watch
          </p>
          <p className="mt-2 text-sm font-bold leading-6 text-white">
            {story.watch}
          </p>
        </div>
      </div>
    </section>
  );
}

function MarketPulseMeter({ value }: { value: number }) {
  const stage = getPulseStage(value);
  const waiting = stage === "Waiting";
  const width = waiting ? 0 : Math.max(5, Math.min(100, value));

  return (
    <section className={`${panelClass} p-5 sm:p-6`}>
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Waves className="size-5 text-cyan-200" aria-hidden />
            <h3 className="text-xl font-black text-white">
              Market Pulse Meter
            </h3>
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-400">
            Generated from TxLINE implied probability movement. It is not
            betting advice.
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm font-black uppercase text-amber-100">
            {waiting ? "Calm / Waiting" : stage}
          </p>
          <p className="text-4xl font-black text-white">{value.toFixed(1)}%</p>
        </div>
      </div>
      <div className="mt-6 h-6 overflow-hidden rounded-full border border-white/10 bg-black/40">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-emerald-300 via-cyan-300 to-fuchsia-300"
          animate={{ width: `${width}%` }}
          transition={{ type: "spring", stiffness: 95, damping: 18 }}
        />
      </div>
      <div className="mt-3 grid grid-cols-3 text-xs font-black text-slate-300">
        <span>Calm</span>
        <span className="text-center">Pressure</span>
        <span className="text-right">Surge</span>
      </div>
    </section>
  );
}

function PressureCards({
  fixture,
  options,
  previousOptions,
}: {
  fixture: FixtureInfo;
  options: ProbabilityOption[];
  previousOptions: ProbabilityOption[];
}) {
  if (!hasResolvedTeams(fixture)) {
    return (
      <section className={`${panelClass} p-5`}>
        <h3 className="text-lg font-black text-white">
          Fixture metadata loading
        </h3>
        <p className="mt-2 text-sm leading-6 text-slate-300">
          Pressure cards will appear after TxLINE fixture metadata resolves team
          names for this FixtureId.
        </p>
      </section>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {options.slice(0, 3).map((option) => {
        const previous = previousOptions.find(
          (item) => item.index === option.index,
        );
        const movement = movementFor(option, previous);
        const valid = isValidPressure(option.pct);

        return (
          <article
            key={`${option.name}-${option.index}`}
            className={`${panelClass} overflow-hidden p-4`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 truncate text-base font-black text-white">
                  {option.label !== "Draw" ? (
                    <CountryFlag teamName={option.label} size="sm" />
                  ) : null}
                  <span className="truncate">{option.label}</span>
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Raw market price {option.price?.toLocaleString() ?? "waiting"}
                </p>
              </div>
              <Gauge className="size-5 shrink-0 text-cyan-200" aria-hidden />
            </div>
            <p className="mt-5 text-4xl font-black text-white">
              {valid ? option.pct.toFixed(1) : "0.0"}
              <span className="text-lg text-slate-300">%</span>
            </p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-cyan-300"
                animate={{ width: `${valid ? Math.max(3, option.pct) : 0}%` }}
              />
            </div>
            <p className="mt-3 text-xs font-black uppercase text-amber-100">
              {valid ? movement : "Waiting"}
            </p>
          </article>
        );
      })}
    </div>
  );
}

function EventTicker({
  selectedFixtureId,
}: {
  selectedFixtureId?: number | null;
}) {
  const timeline = useArenaStore((state) => state.timeline);
  const events = timeline
    .reduce<typeof timeline>((unique, event) => {
      const message = fanTickerSummary(event, selectedFixtureId);
      const repeated = unique.some(
        (item) =>
          fanTickerSummary(item, selectedFixtureId) === message &&
          Math.abs(item.timestamp - event.timestamp) < 8_000,
      );

      return repeated ? unique : [...unique, event];
    }, [])
    .slice(0, 6);

  return (
    <section className={`${panelClass} p-5`}>
      <div className="mb-4 flex items-center gap-2">
        <Activity className="size-5 text-amber-200" aria-hidden />
        <h3 className="text-lg font-black text-white">Broadcast Ticker</h3>
      </div>
      <div className="space-y-2">
        {events.length === 0 ? (
          <p className="rounded-[8px] border border-white/10 bg-black/24 p-4 text-sm text-slate-300">
            Waiting for TxLINE updates. Demo Replay can animate this room for
            judging windows.
          </p>
        ) : (
          events.map((event) => (
            <div
              key={event.id}
              className="flex items-start justify-between gap-3 rounded-[8px] border border-white/10 bg-black/24 p-3"
            >
              <div>
                <p className="text-sm font-black text-white">
                  {fanTickerSummary(event, selectedFixtureId)}
                </p>
                {event.rawMarketType ? (
                  <p className="mt-1 text-xs text-slate-500">
                    Raw market type: {event.rawMarketType}
                  </p>
                ) : null}
              </div>
              <span className="shrink-0 text-xs text-slate-500">
                {formatTimestamp(event.timestamp)}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

function PunditFeed({ message }: { message: string }) {
  return (
    <section className={`${panelClass} p-5`}>
      <div className="flex items-center gap-2">
        <Bot className="size-5 text-emerald-200" aria-hidden />
        <h3 className="text-lg font-black text-white">AI Pundit</h3>
      </div>
      <p className="mt-3 rounded-[8px] border border-white/10 bg-black/24 p-4 text-sm font-semibold leading-6 text-slate-100">
        {message}
      </p>
    </section>
  );
}

function ApiProofPanel({
  fixtureId,
  demoMode,
}: {
  fixtureId?: number;
  demoMode: boolean;
}) {
  const statuses = useArenaStore((state) => state.statuses);
  const latestOdds = useArenaStore((state) => state.latestOdds);
  const latestScore = useArenaStore((state) => state.latestScore);
  const rows = [
    ["TxLINE odds stream", statusLabel[statuses.odds]],
    ["TxLINE scores stream", statusLabel[statuses.scores]],
    ["Last odds update", safeTime(latestOdds?.Ts)],
    ["Last score update", safeTime(latestScore?.Ts)],
    ["Current FixtureId", fixtureId ? String(fixtureId) : "Waiting"],
    ["Data mode", demoMode ? "Demo Replay" : "TxLINE connected"],
  ];

  return (
    <section className={`${panelClass} p-5`}>
      <div className="flex items-center gap-2">
        <Zap className="size-5 text-emerald-200" aria-hidden />
        <h3 className="text-lg font-black text-white">Is API connected?</h3>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="rounded-[8px] border border-white/10 bg-black/24 p-3"
          >
            <p className="text-xs text-slate-400">{label}</p>
            <p className="mt-1 flex items-center gap-2 text-sm font-black text-white">
              {label.includes("stream") ? (
                <span
                  className={`size-2 rounded-full ${statusTone(
                    label === "TxLINE odds stream"
                      ? statuses.odds
                      : statuses.scores,
                  )}`}
                />
              ) : null}
              {value}
            </p>
            </div>
        ))}
      </div>
    </section>
  );
}

function TechnicalProof({
  selectedOdds,
}: {
  selectedOdds: TxlineOddsPayload | null;
}) {
  const latestOdds = useArenaStore((state) => state.latestOdds);
  const proofOdds = selectedOdds ?? latestOdds;
  const proofLabel = selectedOdds
    ? "Selected match raw event"
    : "Latest raw stream event";
  const rows = [
    ["Proof scope", proofLabel],
    ["FixtureId", proofOdds?.FixtureId ?? "Waiting"],
    ["SuperOddsType", proofOdds?.SuperOddsType ?? "Waiting"],
    ["InRunning", String(proofOdds?.InRunning ?? "Waiting")],
    ["MarketPeriod", proofOdds?.MarketPeriod ?? "Waiting"],
    ["PriceNames", proofOdds?.PriceNames?.join(", ") ?? "Waiting"],
    [
      "Prices",
      proofOdds?.Prices?.map((price) => price.toLocaleString()).join(", ") ??
        "Waiting",
    ],
    ["Pct", proofOdds?.Pct?.join(", ") ?? "Waiting"],
  ];

  return (
    <details className={`${panelClass} group p-5 sm:p-6`}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
        <span>
          <span className="block text-sm font-black uppercase text-amber-100">
            Technical proof for judges
          </span>
          <span className="mt-1 block text-2xl font-black text-white">
            Raw TxLINE Event
          </span>
        </span>
        <ChevronDown className="size-6 text-slate-300 transition group-open:rotate-180" />
      </summary>
      <div className="mt-5 grid gap-3">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="grid gap-2 rounded-[8px] border border-white/10 bg-black/24 p-3 text-sm sm:grid-cols-[140px_1fr]"
          >
            <span className="font-semibold text-slate-400">{label}</span>
            <span className="break-words font-mono text-xs text-cyan-100">
              {String(value)}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-4 rounded-[8px] border border-white/10 bg-black/24 p-3 text-xs leading-5 text-slate-300">
        InRunning false means this odds update is not marked as live in-play
        data.
      </p>
    </details>
  );
}

export default function FanPulseArena() {
  useTxlineStreams();
  useDemoReplay();
  const fixtureSchedule = useTxlineFixtures();
  const voice = useVoiceCommentary();

  const roomRef = useRef<HTMLElement>(null);
  const audioSignalRef = useRef<{
    leader: string;
    stage: string;
    pct: number;
    messageId: string;
    lastImportantAt: number;
  } | null>(null);
  const [soundEffectsActive, setSoundEffectsActive] = useState(false);
  const [voiceWasMuted, setVoiceWasMuted] = useState(false);
  const [commentaryFrequency, setCommentaryFrequency] =
    useState<CommentaryFrequency>("normal");
  const latestOdds = useArenaStore((state) => state.latestOdds);
  const previousOdds = useArenaStore((state) => state.previousOdds);
  const latestScore = useArenaStore((state) => state.latestScore);
  const demoMode = useArenaStore((state) => state.demoMode);
  const setDemoMode = useArenaStore((state) => state.setDemoMode);
  const [userSelectedFixtureId, setUserSelectedFixtureId] = useState<number | null>(
    null,
  );
  const [lockedDefaultFixtureId, setLockedDefaultFixtureId] = useState<
    number | null
  >(null);

  const incomingFixtureId = latestOdds?.FixtureId ?? latestScore?.FixtureId;
  const incomingFixture = fixtureSchedule.getFixtureById(incomingFixtureId);
  const defaultFixtureId = useMemo(() => {
    if (demoMode) {
      return demoFixtures[0]?.FixtureId ?? null;
    }

    if (incomingFixture && hasResolvedTeams(incomingFixture)) {
      return incomingFixture.FixtureId;
    }

    return (
      fixtureSchedule.fixtures.find((candidate) => hasResolvedTeams(candidate))
        ?.FixtureId ??
      fixtureSchedule.fixtures[0]?.FixtureId ??
      null
    );
  }, [demoMode, fixtureSchedule.fixtures, incomingFixture]);

  useEffect(() => {
    if (lockedDefaultFixtureId !== null || !defaultFixtureId) {
      return;
    }

    const timeoutId = window.setTimeout(
      () => setLockedDefaultFixtureId(defaultFixtureId),
      0,
    );

    return () => window.clearTimeout(timeoutId);
  }, [defaultFixtureId, lockedDefaultFixtureId]);

  const fixtureId =
    (demoMode
      ? demoFixtures[0]?.FixtureId
      : userSelectedFixtureId ?? lockedDefaultFixtureId) ??
    defaultFixtureId ??
    undefined;
  const fixture = getDisplayFixture(
    fixtureId,
    demoMode,
    fixtureSchedule.fixtures,
  );
  const selectedOdds =
    latestOdds?.FixtureId === fixture.FixtureId ? latestOdds : null;
  const selectedPreviousOdds =
    previousOdds?.FixtureId === fixture.FixtureId ? previousOdds : null;
  const selectedScore =
    latestScore?.FixtureId === fixture.FixtureId ? latestScore : null;
  const hasUnmappedIncomingFixture = Boolean(
    incomingFixtureId && !incomingFixture && incomingFixtureId !== fixture.FixtureId,
  );
  const fixtureFallbackOptions = useMemo<ProbabilityOption[]>(
    () => [
      {
        label: fixture.Participant1,
        name: "part1",
        pct: 38.4,
        price: 2604,
        index: 0,
      },
      { label: "Draw", name: "draw", pct: 31.2, price: 3205, index: 1 },
      {
        label: fixture.Participant2,
        name: "part2",
        pct: 30.4,
        price: 3289,
        index: 2,
      },
    ],
    [fixture.Participant1, fixture.Participant2],
  );
  const options = useMemo(() => {
    const live = getProbabilityOptions(selectedOdds, fixture);
    return live.length ? live : fixtureFallbackOptions;
  }, [fixture, fixtureFallbackOptions, selectedOdds]);
  const previousOptions = useMemo(
    () => getProbabilityOptions(selectedPreviousOdds, fixture),
    [fixture, selectedPreviousOdds],
  );
  const fixtureResolved = hasResolvedTeams(fixture);
  const readableFixture = getReadableFixtureTitle(fixture);
  const story =
    demoMode
      ? demoStoryFor(options)
      : !fixtureResolved && selectedOdds?.FixtureId === fixture.FixtureId
      ? {
          leader: "TxLINE fixture",
          headline:
            selectedOdds.InRunning === true
              ? "Live signal detected"
              : "Fixture metadata loading",
          explanation:
            "TxLINE signal detected. Team names are still loading from fixture metadata, so FanPulse is not showing team pressure yet.",
          changed: "Fixture metadata loading",
          watch: "Waiting for team metadata.",
        }
      : storyFor(options, selectedOdds);
  const leaderOption = useMemo(
    () =>
      strongestOption(options) ??
      options[0] ?? {
        label: "No market",
        name: "none",
        pct: 0,
        index: 0,
      },
    [options],
  );
  const leaderPct = isValidPressure(leaderOption.pct) ? leaderOption.pct : 0;
  const punditMessage = punditMessageFor(
    options,
    previousOptions,
    selectedOdds?.SuperOddsType,
  );
  const pulseStage = getPulseStage(leaderOption.pct);
  const roomState = getRoomState({
    demoMode,
    latestOdds: selectedOdds,
    latestScore: selectedScore,
    fixture,
  });
  const matchStatusLabel = getMatchStatusLabel({
    demoMode,
    latestOdds: selectedOdds,
    fixture,
  });
  const scheduleInRunning =
    selectedOdds
      ? selectedOdds.InRunning
      : selectedScore && hasActiveScoreSignal(selectedScore)
        ? true
        : undefined;
  const voiceStatus = voice.speaking
    ? "Speaking"
    : voice.enabled
      ? "On"
      : voiceWasMuted
        ? "Muted"
        : "Off";

  const scrollToRoom = () => {
    roomRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const openFixtureRoom = (nextFixtureId: number) => {
    setUserSelectedFixtureId(nextFixtureId);
    window.setTimeout(scrollToRoom, 50);
  };

  const startDemoReplay = () => {
    setDemoMode(true);
    window.setTimeout(scrollToRoom, 50);
  };

  const handleEnableSound = async () => {
    voice.enable();
    setVoiceWasMuted(false);
    await setSoundEffectsEnabled(true);
    setSoundEffectsActive(true);
    playSoftTick();
  };

  const handleMute = async () => {
    voice.disable();
    setVoiceWasMuted(true);
    await setSoundEffectsEnabled(false);
    setSoundEffectsActive(false);
  };

  const handleToggleVoice = (enabled: boolean) => {
    if (enabled) {
      voice.enable();
      setVoiceWasMuted(false);
    } else {
      voice.disable();
      setVoiceWasMuted(true);
    }
  };

  const handleToggleEffects = async (enabled: boolean) => {
    await setSoundEffectsEnabled(enabled);
    setSoundEffectsActive(enabled);

    if (enabled) {
      playSoftTick();
    }
  };

  useEffect(() => {
    if (!selectedOdds) {
      return;
    }

    const messageId =
      selectedOdds.MessageId ??
      `${selectedOdds.FixtureId ?? "fixture"}-${selectedOdds.Ts ?? Date.now()}`;
    const previous = audioSignalRef.current;

    if (previous?.messageId === messageId) {
      return;
    }

    const activeTeamChanged = previous
      ? previous.leader !== leaderOption.label
      : false;
    const previousStage = previous?.stage;
    const pulseStageChangedUp =
      (previousStage === "Calm" && pulseStage === "Pressure") ||
      (previousStage === "Pressure" && pulseStage === "Surge") ||
      (previousStage === "Calm" && pulseStage === "Surge");
    const pressureJump = previous
      ? Math.abs(leaderOption.pct - previous.pct) > 5
      : false;
    const demoMajorEvent =
      demoMode &&
      (activeTeamChanged || pulseStage !== "Calm" || pressureJump);
    const important =
      activeTeamChanged || pulseStageChangedUp || pressureJump || demoMajorEvent;
    const now = Date.now();
    const frequencyAllows =
      !previous ||
      now - previous.lastImportantAt >= frequencyGapMs(commentaryFrequency);

    audioSignalRef.current = {
      leader: leaderOption.label,
      stage: pulseStage,
      pct: leaderOption.pct,
      messageId,
      lastImportantAt:
        important && frequencyAllows ? now : previous?.lastImportantAt ?? 0,
    };

    if (!important || !frequencyAllows) {
      return;
    }

    if (soundEffectsActive) {
      if (pulseStage === "Surge") {
        playSurgeSound();
      } else if (pulseStage === "Pressure") {
        playPulseSound();
      } else {
        playSoftTick();
      }
    }

    voice.speak(
      spokenLineFor({
        leader: leaderOption,
        stage: pulseStage,
        demoMode,
        marketType: selectedOdds.SuperOddsType,
        inRunning: selectedOdds.InRunning,
      }),
    );
  }, [
    commentaryFrequency,
    demoMode,
    leaderOption,
    pulseStage,
    selectedOdds,
    soundEffectsActive,
    voice,
  ]);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#030706] text-slate-50">
      <section className="relative min-h-screen overflow-hidden">
        <HeroVideoBackground />
        <div className="absolute inset-0 z-[1] bg-[radial-gradient(circle_at_18%_18%,rgba(16,185,129,0.13),transparent_28%),radial-gradient(circle_at_78%_12%,rgba(59,130,246,0.11),transparent_30%),linear-gradient(120deg,rgba(0,0,0,0.58),rgba(17,24,39,0.42)_48%,rgba(30,27,75,0.36)),linear-gradient(180deg,rgba(3,7,18,0.04),rgba(3,7,6,0.80)_96%)]" />
        <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-4 sm:px-6 lg:px-8">
          <header className="flex items-center justify-between gap-4 py-3">
            <Link
              href="/"
              aria-label="Go to FanPulse Arena home"
              className="flex items-center gap-3"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-300/30 bg-cyan-400/10 shadow-[0_0_20px_rgba(34,211,238,0.25)]">
                <Activity className="h-5 w-5 text-cyan-200 drop-shadow-[0_0_10px_rgba(34,211,238,0.45)]" aria-hidden />
              </span>
              <span className="text-lg font-bold tracking-tight text-white">
                FanPulse <span className="hidden sm:inline">Arena</span>
              </span>
            </Link>
            <nav className="flex items-center gap-3 text-sm font-semibold text-slate-200">
              <Link href="/docs" className="hover:text-white">
                Docs
              </Link>
              <button
                type="button"
                onClick={scrollToRoom}
                className="rounded-[8px] border border-white/10 bg-white/10 px-4 py-2 text-white transition hover:bg-white/16"
              >
                Match Room
              </button>
            </nav>
          </header>

          <div className="flex flex-1 items-center justify-center px-2 py-12 sm:px-6 sm:py-16">
            <motion.div
              initial={false}
              animate={{ opacity: 1 }}
              className="mx-auto max-w-4xl text-center"
            >
              <p className="mb-6 font-[family-name:var(--font-inter)] text-xs font-medium uppercase tracking-[0.3em] text-white/70 sm:text-sm">
                VISUAL. LIVE. FOOTBALL.
              </p>
              <h1 className="mx-auto font-[family-name:var(--font-playfair-display)] text-5xl font-bold leading-[0.9] tracking-tight text-white md:text-7xl lg:text-8xl">
                FanPulse Arena
              </h1>
              <p className="mt-6 font-[family-name:var(--font-inter)] text-xl font-semibold leading-relaxed text-cyan-100 md:text-2xl">
                See which team is taking control.
              </p>
              <p className="mx-auto mt-6 max-w-2xl font-[family-name:var(--font-inter)] text-base font-normal leading-8 text-white/80 md:text-lg">
                A visual football match room powered by TxLINE live scores and
                odds movement.
              </p>
              <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={scrollToRoom}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[8px] bg-gradient-to-r from-emerald-300 to-cyan-300 px-5 py-3 font-[family-name:var(--font-inter)] text-sm font-semibold tracking-tight text-slate-950 shadow-[0_18px_60px_rgba(20,184,166,0.32)] transition hover:scale-[1.01]"
                >
                  Enter Match Room
                  <ArrowDown className="size-4" aria-hidden />
                </button>
                <Link
                  href="/docs"
                  className="inline-flex min-h-12 items-center justify-center rounded-[8px] border border-white/12 bg-white/8 px-5 py-3 font-[family-name:var(--font-inter)] text-sm font-semibold tracking-tight text-white transition hover:bg-white/14"
                >
                  View Project Docs
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <MatchCarousel
        fixtures={fixtureSchedule.fixtures}
        activeFixtureId={fixtureId}
        activeInRunning={scheduleInRunning}
        demoMode={demoMode}
        scheduleSource={
          fixture.source === "fallback" ? "fallback" : fixtureSchedule.source
        }
        loading={fixtureSchedule.loading}
        onOpen={openFixtureRoom}
      />

      <JudgeDemoPath onStartDemo={startDemoReplay} />

      <section
        ref={roomRef}
        id="match-room"
        className="relative mx-auto w-full max-w-7xl px-4 pb-20 sm:px-6 lg:px-8"
      >
        <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-black uppercase text-emerald-100">
              Football Match Room
            </p>
            <h2 className="mt-2 flex flex-wrap items-center gap-3 text-4xl font-black leading-tight text-white sm:text-5xl">
              {fixtureResolved ? (
                <>
                  <CountryFlag teamName={fixture.Participant1} size="lg" />
                  <span>{fixture.Participant1}</span>
                  <span className="text-cyan-100">vs</span>
                  <span>{fixture.Participant2}</span>
                  <CountryFlag teamName={fixture.Participant2} size="lg" />
                </>
              ) : (
                <span>{readableFixture.title}</span>
              )}
            </h2>
            {!fixtureResolved ? (
              <p className="mt-3 text-sm font-black text-amber-100">
                Team names loading from fixture metadata
              </p>
            ) : null}
            <p className="mt-3 text-sm font-semibold text-slate-300">
              {fixture.stage} · {formatKickoffUtc(fixture.StartTime)}
            </p>
          </div>
          <DemoToggle />
        </div>

        <div className="mb-5 flex flex-wrap gap-2 text-xs font-black text-slate-200">
          <span
            className={`rounded-[6px] border px-2 py-1 ${
              fixtureResolved && roomState.badge === "LIVE NOW"
                ? "border-emerald-300/60 bg-emerald-300 text-slate-950"
                : roomState.badge === "Demo Replay"
                  ? "border-amber-300/50 bg-amber-300/18 text-amber-50"
                  : "border-white/10 bg-white/10 text-slate-200"
            }`}
          >
            {roomState.badge}
          </span>
          {!fixtureResolved ? (
            <>
              <span className="rounded-[6px] border border-amber-300/40 bg-amber-300/14 px-2 py-1 text-amber-50">
                Fixture metadata loading
              </span>
              <span className="rounded-[6px] border border-cyan-300/30 bg-cyan-300/10 px-2 py-1 text-cyan-50">
                TxLINE signal detected
              </span>
            </>
          ) : null}
          {matchStatusLabel !== roomState.badge ? (
            <span className="rounded-[6px] border border-white/10 bg-white/10 px-2 py-1">
              {matchStatusLabel}
            </span>
          ) : null}
          <span className="rounded-[6px] border border-white/10 bg-white/10 px-2 py-1">
            Match ID: {fixture.FixtureId || "Waiting"}
          </span>
          <span className="rounded-[6px] border border-white/10 bg-white/10 px-2 py-1">
            Kickoff: {formatKickoffLocal(fixture.StartTime)}
          </span>
          <span className="rounded-[6px] border border-white/10 bg-white/10 px-2 py-1">
            UTC: {formatKickoffUtc(fixture.StartTime)}
          </span>
          <span className="rounded-[6px] border border-white/10 bg-white/10 px-2 py-1">
            Data source: {roomState.dataSource}
          </span>
          {hasUnmappedIncomingFixture ? (
            <span className="rounded-[6px] border border-amber-300/40 bg-amber-300/14 px-2 py-1 text-amber-50">
              Unmapped TxLINE fixture received
            </span>
          ) : null}
        </div>

        <div
          className={`mb-5 rounded-[8px] border p-4 text-sm font-semibold leading-6 ${
            demoMode
              ? "border-amber-300/40 bg-amber-300/14 text-amber-50"
              : roomState.badge === "LIVE NOW"
                ? "border-emerald-300/30 bg-emerald-300/10 text-emerald-50"
                : "border-cyan-300/25 bg-cyan-300/10 text-cyan-50"
          }`}
        >
          {roomState.text}
        </div>

        <div className="mb-5 grid gap-3 sm:grid-cols-4">
          <div className={`${panelClass} p-4 sm:col-span-2`}>
            <p className="text-xs font-semibold text-slate-400">Score</p>
            <p className="mt-2 text-xl font-black text-white">
              <ScoreLine score={selectedScore} fixture={fixture} />
            </p>
          </div>
          <div className={`${panelClass} p-4`}>
            <p className="text-xs font-semibold text-slate-400">Market signal</p>
            <p className="mt-2 text-sm font-black text-white">
              {humanizeMarketSignal(selectedOdds?.SuperOddsType)}
            </p>
          </div>
          <div className={`${panelClass} p-4`}>
            <p className="text-xs font-semibold text-slate-400">Data source</p>
            <p className="mt-2 text-sm font-black text-white">
              {roomState.dataSource}
            </p>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-5">
            <AnimatedPitch
              fixture={fixture}
              options={options}
              mode={roomState.pitchMode}
            />
            <PressureCards
              fixture={fixture}
              options={options}
              previousOptions={previousOptions}
            />
          </div>
          <div className="space-y-5">
            <MatchStoryCard story={story} />
            <MarketPulseMeter value={leaderPct} />
          </div>
        </div>

        <div className="mt-5">
          <SoundControl
            voiceEnabled={voice.enabled}
            soundEffectsEnabled={soundEffectsActive}
            voiceStatus={voiceStatus}
            frequency={commentaryFrequency}
            onEnableSound={handleEnableSound}
            onMute={handleMute}
            onStopVoice={voice.stop}
            onToggleVoice={handleToggleVoice}
            onToggleEffects={handleToggleEffects}
            onFrequencyChange={setCommentaryFrequency}
          />
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
          <PunditFeed message={punditMessage} />
          <EventTicker selectedFixtureId={fixture.FixtureId} />
        </div>

        <p className="mt-4 text-xs leading-5 text-slate-400">
          Team labels come from TxLINE participant order when team names are
          unavailable.
        </p>

        <div className="mt-8">
          <ApiProofPanel fixtureId={fixtureId} demoMode={demoMode} />
        </div>
      </section>

      <section className="relative mx-auto w-full max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          <section className={`${panelClass} p-6`}>
            <div className="flex items-center gap-2">
              <Users className="size-5 text-cyan-200" aria-hidden />
              <h2 className="text-2xl font-black text-white">
                Who uses this?
              </h2>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {audiences.map((audience) => (
                <article
                  key={audience.title}
                  className="rounded-[8px] border border-white/10 bg-black/24 p-4"
                >
                  <h3 className="font-black text-white">{audience.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-300">
                    {audience.body}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section className={`${panelClass} p-6`}>
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-emerald-200" aria-hidden />
              <h2 className="text-2xl font-black text-white">
                Why TxLINE matters
              </h2>
            </div>
            <p className="mt-4 text-sm leading-6 text-slate-300">
              TxLINE provides normalized real-time sports data and odds
              movement. FanPulse uses fixture IDs to resolve team names, scores
              to frame the match, and odds movement to detect pressure swings.
            </p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {["TxLINE data", "FanPulse engine", "Match Story for fans"].map(
                (step, index) => (
                  <div
                    key={step}
                    className="rounded-[8px] border border-white/10 bg-black/24 p-4"
                  >
                    <p className="text-xs font-black text-amber-100">
                      Step {index + 1}
                    </p>
                    <p className="mt-2 text-sm font-black text-white">{step}</p>
                  </div>
                ),
              )}
            </div>
          </section>
        </div>

        <div className="mt-8">
          <TechnicalProof selectedOdds={selectedOdds} />
        </div>
      </section>

      <footer className="relative border-t border-white/10 bg-black/30 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
          <Link
            href="/"
            aria-label="Go to FanPulse Arena home"
            className="inline-flex items-center gap-3"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-300/30 bg-cyan-400/10 shadow-[0_0_20px_rgba(34,211,238,0.22)]">
              <Activity className="h-5 w-5 text-cyan-200" aria-hidden />
            </span>
            <span className="text-lg font-bold tracking-tight text-white">
              FanPulse Arena
            </span>
          </Link>
          <p className="font-[family-name:var(--font-inter)] text-sm font-semibold text-white/70">
            Live football data, turned into match emotion.
          </p>
        </div>
      </footer>
    </main>
  );
}
