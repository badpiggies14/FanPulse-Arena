export type StreamKind = "odds" | "scores";
export type StreamSource = "live" | "demo";
export type ConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "error";

export type TxlineOddsPayload = {
  FixtureId?: number;
  MessageId?: string;
  Ts?: number;
  Bookmaker?: string;
  BookmakerId?: number;
  SuperOddsType?: string;
  GameState?: unknown;
  InRunning?: boolean;
  MarketParameters?: unknown;
  MarketPeriod?: string;
  PriceNames?: string[];
  Prices?: number[];
  Pct?: Array<string | number>;
  [key: string]: unknown;
};

export type TxlineScorePayload = {
  FixtureId?: number;
  MessageId?: string;
  Ts?: number;
  [key: string]: unknown;
};

export type ProbabilityOption = {
  label: string;
  name: string;
  pct: number;
  price?: number;
  index: number;
};

export type MarketPulse = {
  label: string;
  leader: string;
  pct: number;
  delta: number;
  direction: "rising" | "cooling" | "steady";
};

export type ArenaTimelineEvent = {
  id: string;
  type: StreamKind;
  source: StreamSource;
  fixtureId?: number;
  timestamp: number;
  summary: string;
  rawMarketType?: string;
};

export type MarketSignalKind =
  | "result"
  | "overUnder"
  | "asianHandicap"
  | "goal"
  | "unknown";

import {
  FixtureInfo,
  getFixtureInfo,
} from "@/lib/fixtures";
import { resolveParticipantName } from "@/lib/fixture-resolver";

export function labelPriceName(
  name: string | undefined,
  index: number,
  fixtureId?: number,
  fixture?: FixtureInfo | null,
) {
  if (!name) {
    return `Option ${index + 1}`;
  }

  return resolveParticipantName(name, fixture ?? getFixtureInfo(fixtureId));
}

function toNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

export function normalizeTimestamp(ts: unknown) {
  const value = toNumber(ts);

  if (!value) {
    return Date.now();
  }

  if (value > 1_000_000_000_000) {
    return value;
  }

  if (value > 1_000_000_000) {
    return value * 1000;
  }

  return Date.now();
}

export function formatTimestamp(timestamp: number) {
  return new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(timestamp));
}

export function getProbabilityOptions(
  odds?: TxlineOddsPayload | null,
  fixture?: FixtureInfo | null,
): ProbabilityOption[] {
  if (!odds?.Pct?.length) {
    return [];
  }

  return odds.Pct.map((pctValue, index) => {
    const pct = toNumber(pctValue) ?? 0;
    const name = odds.PriceNames?.[index] ?? `option-${index + 1}`;
    const price = toNumber(odds.Prices?.[index]);
    const marketKind = getMarketSignalKind(odds.SuperOddsType);
    const normalizedName = name.toLowerCase();
    const label =
      marketKind === "overUnder"
        ? normalizedName.includes("under") || index === 1
          ? "Under Goals"
          : "Over Goals"
        : labelPriceName(name, index, odds.FixtureId, fixture);

    return {
      label,
      name,
      pct,
      price: price ?? undefined,
      index,
    };
  });
}

export function humanizeMarketSignal(market?: string | null) {
  if (!market) {
    return "Awaiting market signal";
  }

  const kind = getMarketSignalKind(market);

  if (kind === "result") {
    return "Match result pressure";
  }

  if (kind === "overUnder") {
    return "Goal expectation moved";
  }

  if (kind === "asianHandicap") {
    return "Goal handicap market shifted";
  }

  if (kind === "goal") {
    return "Goal market changed";
  }

  return "A new TxLINE market signal arrived";
}

export function getMarketSignalKind(market?: string | null): MarketSignalKind {
  if (!market) {
    return "unknown";
  }

  const normalized = market.toUpperCase();

  if (normalized.includes("1X2") || normalized.includes("PARTICIPANT_RESULT")) {
    return "result";
  }

  if (normalized.includes("OVERUNDER")) {
    return "overUnder";
  }

  if (normalized.includes("ASIANHANDICAP") || normalized.includes("HANDICAP")) {
    return "asianHandicap";
  }

  if (normalized.includes("GOAL") || normalized.includes("TOTAL")) {
    return "goal";
  }

  return "unknown";
}

export function getPulseStage(pct: number) {
  if (!Number.isFinite(pct) || pct <= 0) {
    return "Waiting";
  }

  if (pct >= 60) {
    return "Surge";
  }

  if (pct >= 45) {
    return "Pressure";
  }

  return "Calm";
}

export function buildMarketPulse(
  odds?: TxlineOddsPayload | null,
  previous?: TxlineOddsPayload | null,
): MarketPulse {
  const options = getProbabilityOptions(odds);

  if (options.length === 0) {
    return {
      label: "Awaiting market pulse",
      leader: "No market",
      pct: 0,
      delta: 0,
      direction: "steady",
    };
  }

  const leader = options.reduce((best, option) =>
    option.pct > best.pct ? option : best,
  );

  if (!Number.isFinite(leader.pct) || leader.pct <= 0) {
    return {
      label: "Awaiting market pulse",
      leader: "No market",
      pct: 0,
      delta: 0,
      direction: "steady",
    };
  }
  const previousLeader = getProbabilityOptions(previous).find(
    (option) => option.index === leader.index,
  );
  const delta = previousLeader ? leader.pct - previousLeader.pct : 0;
  const direction =
    Math.abs(delta) < 0.2 ? "steady" : delta > 0 ? "rising" : "cooling";

  let label = `${leader.label} pressure holding`;
  if (leader.label === "Draw") {
    label =
      direction === "rising"
        ? "Draw zone gaining weight"
        : "Draw zone holding shape";
  } else if (direction === "cooling") {
    label = `${leader.label} pressure easing`;
  } else {
    label =
      direction === "steady"
        ? `${leader.label} pressure holding`
        : `${leader.label} momentum building`;
  }

  return {
    label,
    leader: leader.label,
    pct: leader.pct,
    delta,
    direction,
  };
}

export function summarizeOdds(
  odds: TxlineOddsPayload,
  pulse = buildMarketPulse(odds),
) {
  if (odds.InRunning === false) {
    return "Pre-match market signal received.";
  }

  if (pulse.pct === 0) {
    return "Waiting for stronger TxLINE signal.";
  }

  const marketKind = getMarketSignalKind(odds.SuperOddsType);

  if (marketKind === "overUnder") {
    return "Goal expectation moved. The market is reacting to a possible scoring shift.";
  }

  if (marketKind === "asianHandicap") {
    return "Goal handicap market shifted. FanPulse detected a new pressure signal.";
  }

  if (marketKind === "goal") {
    return "Goal market changed.";
  }

  if (marketKind === "unknown") {
    return "A new TxLINE market signal arrived.";
  }

  if (pulse.leader === "Draw") {
    return pulse.direction === "rising"
      ? "Draw pressure is growing."
      : "Draw pressure is holding.";
  }

  if (pulse.direction === "steady") {
    return `Market is leaning toward ${pulse.leader}.`;
  }

  return pulse.direction === "rising"
    ? `${pulse.leader} pressure is building.`
    : `${pulse.leader} pressure is easing.`;
}

export function explainLatestOdds(
  odds?: TxlineOddsPayload | null,
  pulse = buildMarketPulse(odds),
) {
  if (!odds || pulse.pct === 0) {
    return "FanPulse is waiting for the next TxLINE odds movement. Once it arrives, this card explains the match pressure in plain language.";
  }

  return `${pulse.leader} is carrying ${pulse.pct.toFixed(
    1,
  )}% implied pressure in this market. FanPulse reads this as ${pulse.label.toLowerCase()}.`;
}

function readString(payload: TxlineScorePayload, keys: string[]) {
  for (const key of keys) {
    const value = payload[key];
    if (typeof value === "string" && value.trim().length > 0) {
      return value;
    }
  }

  return null;
}

function readNumber(payload: TxlineScorePayload, keys: string[]) {
  for (const key of keys) {
    const value = toNumber(payload[key]);
    if (value !== null) {
      return value;
    }
  }

  return null;
}

export function summarizeScore(score: TxlineScorePayload) {
  const fixture = getFixtureInfo(score.FixtureId);
  const homeLabel = fixture?.homeTeam ?? "Home side";
  const awayLabel = fixture?.awayTeam ?? "Away side";
  const home = readNumber(score, [
    "HomeScore",
    "homeScore",
    "Home",
    "ScoreHome",
  ]);
  const away = readNumber(score, [
    "AwayScore",
    "awayScore",
    "Away",
    "ScoreAway",
  ]);
  const clock = readString(score, ["Clock", "MatchTime", "Time", "GameClock"]);
  const eventType = readString(score, [
    "EventType",
    "Type",
    "Status",
    "GameState",
    "Period",
  ]);

  if (home !== null && away !== null) {
    return `Score stream: ${homeLabel} ${home} - ${away} ${awayLabel}${
      clock ? ` at ${clock}` : ""
    }.`;
  }

  if (eventType) {
    return `Score stream update: ${eventType}${
      clock ? ` at ${clock}` : ""
    }.`;
  }

  return "Score stream update received.";
}

export function createPunditMessage(
  odds: TxlineOddsPayload,
  pulse: MarketPulse,
  previous?: TxlineOddsPayload | null,
) {
  if (pulse.pct === 0) {
    return "Waiting for stronger TxLINE signal.";
  }

  const marketKind = getMarketSignalKind(odds.SuperOddsType);

  if (marketKind === "overUnder") {
    return "Goal expectation moved. The market is reacting to a possible scoring shift.";
  }

  if (marketKind === "asianHandicap") {
    return "Goal handicap market shifted. FanPulse detected a new pressure signal.";
  }

  if (marketKind === "unknown") {
    return "A new TxLINE market signal arrived.";
  }

  if (!previous) {
    return `First read from the stream: ${pulse.leader} is carrying ${pulse.pct.toFixed(
      1,
    )}% implied pressure in this market.`;
  }

  if (pulse.direction === "steady") {
    return `The market is balanced right now. ${pulse.leader} still holds ${pulse.pct.toFixed(
      1,
    )}% implied pressure, with no major swing.`;
  }

  if (pulse.direction === "cooling") {
    return `The market just softened. ${pulse.leader} is still ahead at ${pulse.pct.toFixed(
      1,
    )}%, but the pressure eased by ${Math.abs(pulse.delta).toFixed(1)} points.`;
  }

  return `The market just shifted. ${pulse.leader} is now carrying ${pulse.pct.toFixed(
    1,
  )}% implied pressure in this market.`;
}
