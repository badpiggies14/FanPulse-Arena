import { FixtureInfo } from "@/lib/fixtures";

export function resolveParticipantName(
  priceName: string | undefined,
  fixture?: FixtureInfo | null,
) {
  if (!priceName) {
    return "Selection";
  }

  const normalized = priceName.toLowerCase();

  if (normalized === "part1") {
    return fixture?.Participant1 ?? "Participant 1";
  }

  if (normalized === "draw") {
    return "Draw";
  }

  if (normalized === "part2") {
    return fixture?.Participant2 ?? "Participant 2";
  }

  return priceName
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
