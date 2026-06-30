"use client";

import { useEffect } from "react";
import { TxlineOddsPayload, TxlineScorePayload } from "@/lib/arena";
import { demoFixtures } from "@/lib/fixtures";
import { useArenaStore } from "@/store/live-arena-store";

function demoPercentages(tick: number) {
  const teamOne = 39 + Math.sin(tick / 1.8) * 7 + Math.cos(tick / 4) * 2;
  const draw = 31 + Math.sin(tick / 2.4 + 1.2) * 4;
  const teamTwo = 100 - teamOne - draw;
  const values = [teamOne, draw, teamTwo].map((value) =>
    Math.max(12, Math.min(64, value)),
  );
  const total = values.reduce((sum, value) => sum + value, 0);

  return values.map((value) => Number(((value / total) * 100).toFixed(3)));
}

function priceFromPct(pct: number) {
  return Math.round(100000 / Math.max(pct, 1));
}

function createDemoOdds(tick: number): TxlineOddsPayload {
  const percentages = demoPercentages(tick);
  const fixture = demoFixtures[0];

  return {
    FixtureId: fixture.fixtureId,
    MessageId: `demo-odds-${tick}`,
    Ts: Date.now(),
    Bookmaker: "TXLineStablePriceDemargined",
    BookmakerId: 10021,
    SuperOddsType: "1X2_PARTICIPANT_RESULT",
    GameState: tick % 2 === 0 ? "active-demo-read" : null,
    InRunning: tick > 2,
    MarketParameters: null,
    MarketPeriod: tick < 15 ? "half=1" : "half=2",
    PriceNames: ["part1", "draw", "part2"],
    Prices: percentages.map(priceFromPct),
    Pct: percentages.map((value) => value.toFixed(3)),
  };
}

function createDemoScore(tick: number): TxlineScorePayload {
  const fixture = demoFixtures[0];
  const minute = Math.min(90, 8 + tick * 3);
  const homeScore = tick > 9 ? 1 : 0;
  const awayScore = tick > 18 ? 1 : 0;

  return {
    FixtureId: fixture.fixtureId,
    MessageId: `demo-score-${tick}`,
    Ts: Date.now(),
    Clock: `${minute}'`,
    Period: minute <= 45 ? "first half" : "second half",
    EventType:
      tick % 6 === 0
        ? "final-third pressure"
        : tick % 4 === 0
          ? "tempo swing"
          : "match rhythm",
    HomeScore: homeScore,
    AwayScore: awayScore,
  };
}

export function useDemoReplay() {
  const demoMode = useArenaStore((state) => state.demoMode);
  const addOddsEvent = useArenaStore((state) => state.addOddsEvent);
  const addScoreEvent = useArenaStore((state) => state.addScoreEvent);

  useEffect(() => {
    if (!demoMode) {
      return;
    }

    let tick = 0;

    const emitDemoFrame = () => {
      tick += 1;
      addOddsEvent(createDemoOdds(tick), "demo");
      addScoreEvent(createDemoScore(tick), "demo");
    };

    emitDemoFrame();
    const intervalId = window.setInterval(emitDemoFrame, 2000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [addOddsEvent, addScoreEvent, demoMode]);
}
