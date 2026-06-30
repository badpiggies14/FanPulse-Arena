import Link from "next/link";
import {
  Activity,
  BadgeDollarSign,
  BookOpen,
  MapPinned,
  Radio,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";

const sections = [
  {
    title: "Product",
    body: "FanPulse Arena is a football match room for fans, communities, streamers, and creators. It turns TxLINE data into a visual story of pressure, momentum, and turning points while separating API connection from live play.",
  },
  {
    title: "Problem",
    body: "Raw sports data is hard to understand during a match. Fixture IDs, market codes, and odds percentages do not tell a normal fan what the match feels like.",
  },
  {
    title: "Solution",
    body: "FanPulse uses TxLINE scores, odds movement, and in-running signals to show a glowing pitch, pressure cards, a pulse meter, broadcast-style ticker, local voice commentary, and simple fan context.",
  },
];

const businessModel = [
  "Freemium fan rooms",
  "Creator watch-party dashboards",
  "Team and community match rooms",
  "Sponsored recap cards",
  "Premium match-signal insights",
];

export default function DocsPage() {
  return (
    <main className="min-h-screen bg-[#030706] text-slate-50">
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between gap-4 py-4">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-[8px] border border-emerald-200/30 bg-emerald-300/12 text-emerald-100">
              <Sparkles className="size-5" aria-hidden />
            </span>
            <span className="font-black text-white">FanPulse Arena</span>
          </Link>
          <Link
            href="/"
            className="rounded-[8px] border border-white/10 bg-white/10 px-4 py-2 text-sm font-bold text-white transition hover:bg-white/16"
          >
            Open Match Room
          </Link>
        </header>

        <section className="py-14">
          <h1 className="max-w-3xl text-4xl font-black leading-tight text-white sm:text-6xl">
            Football Match Room Docs
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-slate-300">
            FanPulse Arena is a TxLINE World Cup Hackathon project in the
            Consumer and Fan Experiences track. It is a fan engagement product,
            not a betting product: TxLINE data becomes match pressure, momentum,
            and fan-readable stories.
          </p>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {sections.map((section) => (
            <article
              key={section.title}
              className="rounded-[8px] border border-white/10 bg-white/[0.075] p-5 backdrop-blur-xl"
            >
              <BookOpen className="size-5 text-cyan-200" aria-hidden />
              <h2 className="mt-4 text-lg font-bold text-white">
                {section.title}
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                {section.body}
              </p>
            </article>
          ))}
        </section>

        <section className="mt-6 rounded-[8px] border border-white/10 bg-white/[0.075] p-6 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <Radio className="size-5 text-emerald-200" aria-hidden />
            <h2 className="text-2xl font-black text-white">
              How TxLINE Powers It
            </h2>
          </div>
          <p className="mt-4 text-sm leading-6 text-slate-300">
            The browser connects to local EventSource routes. The Next.js
            backend proxy attaches TxLINE credentials server-side, forwards the
            scores and odds streams, and keeps secrets out of the client bundle.
          </p>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <code className="rounded-[8px] border border-white/10 bg-black/30 p-4 text-sm text-cyan-100">
              /api/txline/odds - odds stream proxy
            </code>
            <code className="rounded-[8px] border border-white/10 bg-black/30 p-4 text-sm text-cyan-100">
              /api/txline/scores - scores stream proxy
            </code>
            <code className="rounded-[8px] border border-white/10 bg-black/30 p-4 text-sm text-cyan-100 md:col-span-2">
              /api/txline/fixtures - proxies
              https://txline.txodds.com/api/fixtures/snapshot
            </code>
          </div>
        </section>

        <section className="mt-6 grid gap-4 md:grid-cols-2">
          <article className="rounded-[8px] border border-white/10 bg-white/[0.075] p-6 backdrop-blur-xl">
            <MapPinned className="size-5 text-amber-200" aria-hidden />
            <h2 className="mt-4 text-2xl font-black text-white">
              Fixture Map
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              FanPulse fetches the TxLINE fixtures snapshot to map FixtureId to
              StartTime, Competition, Participant1, Participant2, and match
              stage. That lets the main UI show Colombia vs Portugal or Croatia
              vs Ghana instead of raw participant labels.
            </p>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              Odds selections are translated with the fixture: part1 becomes
              Participant1, draw becomes Draw, and part2 becomes Participant2.
              If the snapshot is unavailable, a local fallback schedule keeps
              the fan experience understandable.
            </p>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              Resolved national teams also receive country flags from the
              flag-icons package, making schedules, pressure cards, and match
              stories easier to scan for fans.
            </p>
          </article>

          <article className="rounded-[8px] border border-white/10 bg-white/[0.075] p-6 backdrop-blur-xl">
            <Activity className="size-5 text-cyan-200" aria-hidden />
            <h2 className="mt-4 text-2xl font-black text-white">
              Match Pulse
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              The animated pitch and pulse meter use the highest implied
              pressure from TxLINE odds movement. Calm, Pressure, and Surge help
              fans understand the match without reading technical logs.
            </p>
          </article>
        </section>

        <section className="mt-6 rounded-[8px] border border-white/10 bg-white/[0.075] p-6 backdrop-blur-xl">
          <Activity className="size-5 text-emerald-200" aria-hidden />
          <h2 className="mt-4 text-2xl font-black text-white">
            Voice And Sound
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-300">
            FanPulse uses the browser Web Speech API for short local commentary
            and Web Audio oscillator tones for pulse effects. It does not call a
            paid AI voice API, does not use copyrighted commentary audio, and
            never starts sound until the user clicks Enable Voice.
          </p>
          <p className="mt-3 text-sm leading-6 text-slate-300">
            Commentary is generated from TxLINE odds and scores movement, then
            filtered so only important pressure changes are spoken. This helps
            fans understand match-signal changes without reading fast-moving
            logs.
          </p>
        </section>

        <section className="mt-6 rounded-[8px] border border-white/10 bg-white/[0.075] p-6 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <Users className="size-5 text-cyan-200" aria-hidden />
            <h2 className="text-2xl font-black text-white">Who It Helps</h2>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {[
              "Matchday fans",
              "Football communities",
              "Watch-party streamers",
              "Sports creators",
              "Fan engagement platforms",
            ].map((item) => (
              <div
                key={item}
                className="rounded-[8px] border border-white/10 bg-black/24 p-4 text-sm font-semibold text-slate-100"
              >
                {item}
              </div>
            ))}
          </div>
        </section>

        <section className="mt-6 rounded-[8px] border border-white/10 bg-white/[0.075] p-6 backdrop-blur-xl">
          <ShieldCheck className="size-5 text-emerald-200" aria-hidden />
          <h2 className="mt-4 text-2xl font-black text-white">
            Demo Replay Mode
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-300">
            Judges may open the project when no match is live during review.
            Demo Replay Mode emits clearly labeled simulated TxLINE-like events
            with realistic match names so the pitch, ticker, and pulse meter
            remain easy to judge in a five-minute demo video.
          </p>
        </section>

        <section className="mt-6 rounded-[8px] border border-white/10 bg-white/[0.075] p-6 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <BadgeDollarSign className="size-5 text-amber-200" aria-hidden />
            <h2 className="text-2xl font-black text-white">Business Model</h2>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {businessModel.map((item) => (
              <div
                key={item}
                className="rounded-[8px] border border-white/10 bg-black/24 p-4 text-sm font-semibold text-slate-100"
              >
                {item}
              </div>
            ))}
          </div>
        </section>

        <section className="mt-6 rounded-[8px] border border-amber-300/30 bg-amber-300/12 p-6">
          <h2 className="text-2xl font-black text-white">
            No-Gambling Safety Note
          </h2>
          <p className="mt-3 text-sm leading-6 text-amber-50">
            FanPulse has no gambling CTA, no real-money gaming language, and no
            official tournament branding. Odds movement is used only as
            verified sports data for fan engagement and match storytelling.
          </p>
        </section>

        <section className="mt-6 rounded-[8px] border border-white/10 bg-white/[0.075] p-6 backdrop-blur-xl">
          <h2 className="text-2xl font-black text-white">Setup Instructions</h2>
          <ol className="mt-5 space-y-3 text-sm leading-6 text-slate-300">
            <li>1. Run npm install.</li>
            <li>
              2. Copy the TxLINE env file from the sibling txline-api folder to
              .env.local.
            </li>
            <li>3. Run npm run dev and open the local Next.js URL.</li>
            <li>
              4. Use Demo Replay Mode when no match is live during review.
            </li>
          </ol>
        </section>
      </div>
    </main>
  );
}
