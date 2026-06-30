const countryCodeMap: Record<string, string> = {
  croatia: "hr",
  ghana: "gh",
  panama: "pa",
  england: "gb-eng",
  colombia: "co",
  portugal: "pt",
  "congo dr": "cd",
  "dr congo": "cd",
  uzbekistan: "uz",
  jordan: "jo",
  argentina: "ar",
  algeria: "dz",
  austria: "at",
  brazil: "br",
  japan: "jp",
  france: "fr",
  sweden: "se",
  germany: "de",
  paraguay: "py",
  netherlands: "nl",
  morocco: "ma",
  mexico: "mx",
  "south africa": "za",
  canada: "ca",
  "united states": "us",
  usa: "us",
  spain: "es",
  switzerland: "ch",
  belgium: "be",
  egypt: "eg",
  uruguay: "uy",
  "saudi arabia": "sa",
  norway: "no",
  "ivory coast": "ci",
  "cote d'ivoire": "ci",
  "cote divoire": "ci",
  "côte d’ivoire": "ci",
  "côte d'ivoire": "ci",
  australia: "au",
  "bosnia and herzegovina": "ba",
  qatar: "qa",
  "south korea": "kr",
  czechia: "cz",
  turkey: "tr",
  haiti: "ht",
  scotland: "gb-sct",
  ecuador: "ec",
  curacao: "cw",
  "curaçao": "cw",
  tunisia: "tn",
  "cape verde": "cv",
  iran: "ir",
  "new zealand": "nz",
  senegal: "sn",
  iraq: "iq",
};

function normalizeTeamName(teamName: string) {
  return teamName
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’]/g, "'")
    .replace(/\s+/g, " ");
}

export function getCountryCode(teamName: string): string | null {
  const normalized = normalizeTeamName(teamName);

  return countryCodeMap[normalized] ?? null;
}

export function getInitials(teamName: string) {
  const words = teamName.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return "??";
  }

  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}
