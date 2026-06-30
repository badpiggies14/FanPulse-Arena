export type FixtureInfo = {
  FixtureId: number;
  StartTime: string;
  Competition?: string;
  CompetitionId?: number;
  FixtureGroupId?: number;
  Participant1: string;
  Participant2: string;
  Participant1IsHome?: boolean;
  source: "txline" | "fallback" | "demo" | "unknown";
  fixtureId: number;
  homeTeam: string;
  awayTeam: string;
  kickoffUtc: string;
  stage: string;
  isDemo?: boolean;
};

type RawFixture = Partial<FixtureInfo> & Record<string, unknown>;

const fallbackSeed = [
  [17588245, "Croatia", "Ghana", "2026-06-27T21:00:00Z"],
  [17588402, "Panama", "England", "2026-06-27T21:00:00Z"],
  [17588391, "Colombia", "Portugal", "2026-06-27T23:30:00Z"],
  [17926704, "Congo DR", "Uzbekistan", "2026-06-27T23:30:00Z"],
  [17588325, "Jordan", "Argentina", "2026-06-28T02:00:00Z"],
  [17588326, "Algeria", "Austria", "2026-06-28T02:00:00Z"],
] as const;

export const fallbackFixtures: FixtureInfo[] = fallbackSeed.map(
  ([fixtureId, participant1, participant2, startTime]) =>
    normalizeFixture(
      {
        FixtureId: fixtureId,
        StartTime: startTime,
        Participant1: participant1,
        Participant2: participant2,
        Participant1IsHome: true,
        Competition: "World football",
        FixtureGroupId: 0,
      },
      "fallback",
    ),
);

export const scheduledFixtures = fallbackFixtures;

export const demoFixtures: FixtureInfo[] = [
  normalizeFixture(
    {
      FixtureId: 990001,
      StartTime: "2026-06-27T21:00:00Z",
      Participant1: "Brazil",
      Participant2: "Japan",
      Participant1IsHome: true,
      Competition: "Demo replay",
    },
    "demo",
  ),
  normalizeFixture(
    {
      FixtureId: 990002,
      StartTime: "2026-06-27T23:30:00Z",
      Participant1: "Argentina",
      Participant2: "Austria",
      Participant1IsHome: true,
      Competition: "Demo replay",
    },
    "demo",
  ),
  normalizeFixture(
    {
      FixtureId: 990003,
      StartTime: "2026-06-28T02:00:00Z",
      Participant1: "France",
      Participant2: "Sweden",
      Participant1IsHome: true,
      Competition: "Demo replay",
    },
    "demo",
  ),
];

export const fixtureMap: Record<number, FixtureInfo> = [
  ...fallbackFixtures,
  ...demoFixtures,
].reduce<Record<number, FixtureInfo>>((map, fixture) => {
  map[fixture.FixtureId] = fixture;
  return map;
}, {});

function readString(value: unknown) {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function readNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

export function normalizeFixture(
  raw: RawFixture,
  source: FixtureInfo["source"] = "txline",
): FixtureInfo {
  const fixtureId = readNumber(raw.FixtureId ?? raw.fixtureId) ?? 0;
  const startTime =
    readString(raw.StartTime ?? raw.kickoffUtc) ?? new Date().toISOString();
  const participant1 =
    readString(raw.Participant1 ?? raw.homeTeam) ?? "Home side";
  const participant2 =
    readString(raw.Participant2 ?? raw.awayTeam) ?? "Away side";
  const participant1IsHome =
    typeof raw.Participant1IsHome === "boolean" ? raw.Participant1IsHome : true;
  const homeTeam = participant1IsHome ? participant1 : participant2;
  const awayTeam = participant1IsHome ? participant2 : participant1;
  const competition = readString(raw.Competition) ?? readString(raw.stage);

  return {
    FixtureId: fixtureId,
    StartTime: startTime,
    Competition: competition ?? undefined,
    CompetitionId: readNumber(raw.CompetitionId) ?? undefined,
    FixtureGroupId: readNumber(raw.FixtureGroupId) ?? undefined,
    Participant1: participant1,
    Participant2: participant2,
    Participant1IsHome: participant1IsHome,
    source,
    fixtureId,
    homeTeam,
    awayTeam,
    kickoffUtc: startTime,
    stage: competition ?? "Fixture schedule",
    isDemo: source === "demo",
  };
}

function extractFixtureArray(payload: unknown): RawFixture[] {
  if (Array.isArray(payload)) {
    return payload as RawFixture[];
  }

  if (!payload || typeof payload !== "object") {
    return [];
  }

  const record = payload as Record<string, unknown>;
  const candidates = [
    record.fixtures,
    record.Fixtures,
    record.data,
    record.Data,
    record.items,
    record.Items,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate as RawFixture[];
    }
  }

  return [];
}

export async function fetchFixtures() {
  const response = await fetch("/api/txline/fixtures", {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("TxLINE fixtures snapshot is unavailable.");
  }

  const payload: unknown = await response.json();

  return extractFixtureArray(payload)
    .map((fixture) => normalizeFixture(fixture, "txline"))
    .filter((fixture) => fixture.FixtureId > 0)
    .sort(
      (a, b) =>
        new Date(a.StartTime).getTime() - new Date(b.StartTime).getTime(),
    );
}

export function getFixtureById(
  fixtureId?: number | null,
  fixtures: FixtureInfo[] = fallbackFixtures,
) {
  if (!fixtureId) {
    return null;
  }

  return (
    fixtures.find((fixture) => fixture.FixtureId === fixtureId) ??
    fixtureMap[fixtureId] ??
    null
  );
}

export function getFixtureInfo(fixtureId?: number | null) {
  return getFixtureById(fixtureId);
}

export function getDisplayFixture(
  fixtureId?: number | null,
  demoMode = false,
  fixtures: FixtureInfo[] = fallbackFixtures,
): FixtureInfo {
  const mapped = getFixtureById(fixtureId, fixtures);

  if (mapped) {
    return mapped;
  }

  if (demoMode) {
    return demoFixtures[0];
  }

  return fixtures[0] ?? fallbackFixtures[0];
}

export function formatKickoffUtc(kickoffUtc: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(new Date(kickoffUtc));
}

export function formatKickoffLocal(kickoffUtc: string) {
  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(kickoffUtc));
}

export function getCountdownLabel(
  fixture: FixtureInfo,
  activeFixtureId?: number | null,
  now = Date.now(),
) {
  if (fixture.FixtureId === activeFixtureId) {
    return "Data active now";
  }

  if (fixture.isDemo) {
    return "Demo replay";
  }

  const kickoff = new Date(fixture.StartTime).getTime();
  const diff = kickoff - now;
  const matchWindowMs = 2.25 * 60 * 60 * 1000;

  if (diff < -matchWindowMs) {
    return "Completed";
  }

  if (diff <= 0) {
    return "Waiting for TxLINE data";
  }

  const minutes = Math.ceil(diff / 60_000);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours <= 0) {
    return `Starts in ${remainingMinutes}m`;
  }

  return `Starts in ${hours}h ${remainingMinutes}m`;
}

export function getFixtureStatus(
  fixture: FixtureInfo,
  activeFixtureId?: number | null,
  now = Date.now(),
) {
  if (fixture.FixtureId === activeFixtureId) {
    return "Data active now";
  }

  if (fixture.isDemo) {
    return "Demo";
  }

  if (
    fixture.source === "unknown" ||
    fixture.Participant1 === "Unknown TxLINE fixture" ||
    fixture.Participant2 === "Waiting for team metadata"
  ) {
    return "Waiting";
  }

  const kickoff = new Date(fixture.StartTime).getTime();
  const matchWindowMs = 2.25 * 60 * 60 * 1000;

  if (now < kickoff) {
    return "Upcoming";
  }

  if (now <= kickoff + matchWindowMs) {
    return "Waiting";
  }

  return "Completed";
}
