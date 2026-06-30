"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  demoFixtures,
  fallbackFixtures,
  fetchFixtures,
  FixtureInfo,
  getFixtureById as findFixtureById,
} from "@/lib/fixtures";
import { useArenaStore } from "@/store/live-arena-store";

type FixtureSource = "txline" | "fallback";

export function useTxlineFixtures() {
  const latestOdds = useArenaStore((state) => state.latestOdds);
  const latestScore = useArenaStore((state) => state.latestScore);
  const demoMode = useArenaStore((state) => state.demoMode);
  const [remoteFixtures, setRemoteFixtures] = useState<FixtureInfo[]>([]);
  const [source, setSource] = useState<FixtureSource>("fallback");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;

    async function loadFixtures() {
      setLoading(true);
      setError(null);

      try {
        const snapshot = await fetchFixtures();

        if (cancelled) {
          return;
        }

        if (snapshot.length === 0) {
          setRemoteFixtures([]);
          setSource("fallback");
          setError("TxLINE schedule returned no fixtures.");
        } else {
          setRemoteFixtures(snapshot);
          setSource("txline");
        }
      } catch (loadError) {
        if (cancelled) {
          return;
        }

        setRemoteFixtures([]);
        setSource("fallback");
        setError(
          loadError instanceof Error
            ? loadError.message
            : "TxLINE schedule could not be loaded.",
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadFixtures();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 60_000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  const fixtures = useMemo(() => {
    if (demoMode) {
      return demoFixtures;
    }

    const primary = remoteFixtures.length ? remoteFixtures : fallbackFixtures;
    const merged = new Map<number, FixtureInfo>();

    for (const fixture of fallbackFixtures) {
      merged.set(fixture.FixtureId, fixture);
    }

    for (const fixture of primary) {
      merged.set(fixture.FixtureId, fixture);
    }

    return Array.from(merged.values()).sort(
      (a, b) => {
        const activeFixtureId = latestOdds?.FixtureId ?? latestScore?.FixtureId;

        if (a.FixtureId === activeFixtureId) {
          return -1;
        }

        if (b.FixtureId === activeFixtureId) {
          return 1;
        }

        return (
          new Date(a.StartTime).getTime() - new Date(b.StartTime).getTime()
        );
      },
    );
  }, [demoMode, latestOdds?.FixtureId, latestScore?.FixtureId, remoteFixtures]);

  const activeFixtureId = latestOdds?.FixtureId ?? latestScore?.FixtureId;
  const getFixtureById = useCallback(
    (fixtureId?: number | null) => findFixtureById(fixtureId, fixtures),
    [fixtures],
  );
  const activeFixture = useMemo(
    () => getFixtureById(activeFixtureId),
    [activeFixtureId, getFixtureById],
  );
  const todayKey = new Date(now).toISOString().slice(0, 10);

  const todayFixtures = fixtures.filter((fixture) =>
    fixture.StartTime.startsWith(todayKey),
  );
  const upcomingFixtures = fixtures.filter(
    (fixture) => new Date(fixture.StartTime).getTime() >= now,
  );

  return {
    fixtures,
    todayFixtures,
    upcomingFixtures,
    activeFixture,
    activeFixtureId,
    getFixtureById,
    source: demoMode ? "fallback" : source,
    loading,
    error,
  };
}
