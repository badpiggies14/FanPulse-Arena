# FanPulse Arena

FanPulse Arena is a visual football match room powered by TxLINE.

It turns TxLINE live football data, fixture data, odds movement, and score signals into fan-readable match pressure, momentum visuals, AI-style pundit commentary, broadcast ticker updates, and technical proof for judges.

Track: Consumer and Fan Experiences

## Who It Helps

- Matchday fans who want to understand momentum
- Football communities discussing turning points together
- Watch-party streamers who need match-signal talking points
- Sports creators turning moments into recap content
- Fan engagement platforms building richer match rooms

## Problem

Sports data is powerful, but it is usually hard for fans to read. Scores say what happened, while raw odds movement, fixture IDs, and market signals require too much interpretation during a match.

## Solution

FanPulse Arena keeps the TxLINE integration server-side, then translates scores, odds movement, and in-running signals into a fan-first watch room:

- Today and next match cards with real team names
- Country flags beside national teams for faster fan recognition
- Match Schedule / Match Hub powered by the TxLINE fixtures snapshot
- Animated football pitch showing home, draw, and away pressure zones
- Big Match Story headline with one clear fan explanation
- Market Pulse Meter with Calm, Pressure, and Surge states
- Pressure cards with implied pressure, raw market price, and movement
- Opt-in browser voice commentary and simple Web Audio sound effects
- Broadcast-style event ticker with the last six fan-readable updates
- Collapsible Raw TxLINE Event proof for judges

## How TxLINE Powers It

The browser never calls TxLINE directly. It connects to local Next.js API routes:

- `/api/txline/odds` proxies `https://txline.txodds.com/api/odds/stream`
- `/api/txline/scores` proxies `https://txline.txodds.com/api/scores/stream`
- `/api/txline/fixtures` proxies `https://txline.txodds.com/api/fixtures/snapshot`

The proxy routes attach these server-side headers:

- `Authorization: Bearer ${TXLINE_JWT}`
- `X-Api-Token: ${TXLINE_API_TOKEN}`
- `Accept: text/event-stream`
- `Cache-Control: no-cache`

The frontend uses EventSource against the local stream routes and fetches the fixtures snapshot on page load. It turns TxLINE fields like `FixtureId`, `StartTime`, `Competition`, `Participant1`, `Participant2`, `SuperOddsType`, `MarketPeriod`, `PriceNames`, `Prices`, and `Pct` into match stories and visual momentum.

## Fixture Map

`src/lib/fixtures.ts` fetches and normalizes the TxLINE fixtures snapshot so the app can resolve FixtureId into kickoff time, competition, Participant1, Participant2, and stage. This lets the app show real match names such as Croatia vs Ghana, Colombia vs Portugal, and Jordan vs Argentina instead of raw participant order.

`src/lib/country-flags.ts` maps resolved national-team names to ISO flag codes from `flag-icons`, so the schedule, match room, pressure cards, and match story show both names and flags. Missing mappings fall back gracefully to initials or a neutral icon.

When TxLINE sends:

- `part1`, FanPulse shows Participant1
- `draw`, FanPulse shows Draw
- `part2`, FanPulse shows Participant2

If the fixtures snapshot is unavailable or missing the active FixtureId, FanPulse uses a local fallback schedule with the hackathon fixtures. Demo-only fixtures use clearly separate simulated IDs and names such as Brazil vs Japan, Argentina vs Austria, and France vs Sweden.

## Match Schedule / Match Hub

The Match Schedule sits near the top of the homepage so fans know which teams are scheduled, when kickoff happens in their local timezone, what the UTC time is, and which fixture is receiving TxLINE market data. When an odds event arrives, FanPulse reads its `FixtureId`, resolves it against the schedule, highlights the card as Data active, and updates the match room title. `InRunning: true` is required before the UI labels a fixture as `LIVE NOW`.

## Voice Commentary And Sound

FanPulse uses browser-native audio only:

- Browser Text-to-Speech through `window.speechSynthesis`
- Web Audio oscillator tones for pulse, surge, and soft tick effects
- No paid AI voice API
- No copyrighted commentary audio
- No sound before the user clicks Enable Voice

Commentary is generated locally from TxLINE odds and scores movement. It only speaks important pressure changes, such as a new active team, a Calm-to-Pressure shift, a Pressure-to-Surge shift, or a large implied-pressure move. This helps fans follow the match without reading every fast-moving event.

Demo Replay Mode includes cinematic local commentary lines so judges can hear the broadcast companion experience even when no live match update is arriving.

## Environment Variables

Create `.env.local` from the sibling TxLINE activation folder:

```powershell
Copy-Item "..\txline-api\.env.txline" ".env.local"
```

Required variables:

- `TXLINE_JWT`
- `TXLINE_API_TOKEN`

Do not commit `.env.local`, `.env.txline`, or `wallet.json`.

## Local Run Steps

```powershell
npm install
npm run dev
```

Or start from the placeholder file:

```powershell
Copy-Item ".env.example" ".env.local"
# Add TxLINE credentials to .env.local
npm run dev
```

Then open the local Next.js URL shown in the terminal.

For verification:

```powershell
npm run lint
npm run build
```

## Demo Replay Mode

Judges may review the app when no match is live. Demo Replay Mode emits clearly labeled simulated TxLINE-like odds and score events every two seconds. It animates the pitch glow, pressure cards, pulse meter, ticker, and AI Pundit message without pretending that demo data is live.

When demo mode is off, the app reads from the connected TxLINE odds and scores streams. API connection is shown separately from fixture status, so connected streams do not automatically imply live play.

## Demo Video Plan

1. Open the hero and explain: FanPulse is a visual match room for football fans.
2. Show Match Schedule and how fixture IDs become team names.
3. Enter the Match Room.
4. Point to the animated pitch and explain which side is gaining pressure.
5. Read the Big Match Story and AI Pundit message.
6. Show Calm, Pressure, and Surge on the pulse meter.
7. Toggle Demo Replay Mode if no match is live during review.
8. Open Technical proof for judges and show the raw TxLINE event fields.
9. Explain that real mode uses the TxLINE streams through secure backend routes and only shows `LIVE NOW` when an in-running or active score signal is present.

## Business Model

- Freemium fan rooms
- Creator watch-party dashboards
- Team and community match rooms
- Sponsored recap cards
- Premium live match insights

## Safety / No-Gambling Note

FanPulse Arena is a fan engagement and match storytelling product. It avoids gambling CTAs, real-money gaming language, official tournament logos, and official tournament branding. Odds movement is framed only as verified sports data for pressure, momentum, and community conversation.
