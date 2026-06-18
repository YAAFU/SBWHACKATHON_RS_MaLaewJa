# flow_

> ให้คนกรุงเทพคุมวันของตัวเอง ก่อนที่เมืองจะคุมเรา
> *Help people own their day — before the city owns them.*

**Flow** is a mobile-first web app that combines **task management, time planning, and route planning** into one place. You add the things you need to do; an AI planner arranges them into a realistic day — estimating durations, respecting fixed appointments, inserting the travel/prep steps you forgot, and drawing the route on a map. The goal isn't to make you *do more*; it's to help you **feel in control** of your day, which research links to lower stress.

Built by **Team CAIRO** for the HacKaTech hackathon (PEOPLE Track).

---

## ✨ Features

- **One card = one day.** Home is an agenda of day cards (today first), each showing an AI-suggested title, task count, and your important items.
- **AI day planning.** Tap *จัด flow* and the planner builds two styles — **fastest** and **least-stressful** — with travel time, buffers, and risk points. Pick one and it becomes your editable todolist.
- **Optional everything.** Don't know the exact time or duration? Leave it blank — the AI estimates it. Lock a time as an *anchor* when it must not move.
- **AI fills the gaps.** Going cross-province? It inserts "travel to airport", "check-in", meals, etc. — tagged *เติมโดย AI* so you can edit or remove them.
- **Follow-up chat.** Talk to the planner ("I'm driving myself", "is this an overnight trip?") and it refines the plan.
- **Checkable todolist** with auto-check by time (real clock) or location (simulated) — configurable per day.
- **Step-by-step route map** (MapLibre + OSRM) reachable straight from the todolist.
- **Month view** with a per-day status heat (done / pending / missed) so you can see your consistency and review past days.
- **Mono Editorial design system** — black & white, a single lime accent, MiSans Thai + Space Grotesk.

---

## 🧱 Tech stack

| Layer | Choice |
|---|---|
| Framework | **Next.js 16** (App Router, React 19) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4, custom design tokens |
| AI | **Anthropic Claude** (`@anthropic-ai/sdk`) — Sonnet 4.6 for planning, Haiku 4.5 for light tasks |
| Maps | MapLibre GL + OSRM routing, Nominatim geocoding |
| Validation | Zod |
| Icons / tour | lucide-react, driver.js |
| Tests | Vitest |

All state is browser-local (`localStorage`) — no database required to run.

---

## 🚀 Getting started

### Prerequisites
- **Node.js 20+** (CI deploys on Node 24)
- **pnpm** (`npm i -g pnpm`)
- An **Anthropic API key** (optional — the app falls back to a demo plan without one, but AI features need it)

### Setup

```bash
git clone https://github.com/nicenathapong/flow.git
cd flow
pnpm install

cp .env.example .env.local        # then add your ANTHROPIC_API_KEY

pnpm dev                          # http://localhost:3000
```

### Scripts

| Command | Does |
|---|---|
| `pnpm dev` | Start the dev server |
| `pnpm build` | Production build |
| `pnpm start` | Run the production build |
| `pnpm lint` | ESLint |
| `pnpm test` | Run Vitest |

---

## 📁 Project structure

```
app/
  page.tsx          # the whole app (agenda · day · plan · map · month views)
  layout.tsx
  api/              # server routes (Node runtime)
    plan/           # AI day planner (2 variants, anchors, AI-inserted tasks)
    refine/         # follow-up chat — asks questions, revises tasks
    parse/          # free-text → tasks
    day-tag/        # AI day title
    geocode/        # Nominatim search/reverse
    route/          # OSRM route + travel matrix
    smart-slot/     # find a free day for a new task
components/         # TaskInput, TaskList, Timeline, FlowMap, MonthGrid, ui/, ...
lib/                # types (zod), score, places, osrm, claude client, demoPlans, examples
public/fonts/       # MiSans Thai (woff2)
```

---

## 🤝 Contributing

Contributions are very welcome — bug fixes, features, docs, design, or translations. Here's how to help well:

### Good first ways to contribute
- 🐞 **Report a bug** — open an Issue with steps to reproduce, expected vs actual, and a screenshot/screen recording (mobile width matters).
- 💡 **Propose a feature** — open an Issue describing the *problem* first, then your idea. Smaller, focused proposals merge faster.
- 📝 **Improve docs** — fix typos, clarify setup, add examples.
- 🎨 **Polish UI** — follow the design rules below.
- 🌏 **Translate** — the UI is Thai-first; clean English strings are welcome.

### Workflow
1. **Fork** the repo and create a branch: `git checkout -b feat/short-description`.
2. Make focused changes (one concern per PR).
3. Before pushing, make sure it's green:
   ```bash
   pnpm lint
   npx tsc --noEmit
   pnpm build
   pnpm test
   ```
4. **Commit** in [Conventional Commits](https://www.conventionalcommits.org/) style: `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`.
5. **Open a PR** against `main` with a clear description and before/after screenshots for any UI change.

### Code & design conventions
- **TypeScript strict** — avoid `any`; prefer the Zod schemas in `lib/types.ts` as the source of truth.
- **Match the surrounding code** — same naming, comment density, and idioms.
- **Punctuation:** use a hyphen `-`, not an em dash. Write human, not AI-sounding copy.
- **Font rule (hard):** Thai text is **always MiSans Thai** (the default). Latin letters, numbers, time, and percentages use **Space Grotesk** via the `.font-grotesk` class. **Never render Thai in Space Grotesk.**
- **Design system:** white background, ink `#111`, one accent — lime `#D6FF3F` (use `#9CC400` on white). Amber `#F59E0B` is for warnings only. 1.5px ink borders, generous whitespace, big left-aligned headings.
- Keep AI prompts in the relevant `app/api/*/route.ts`; keep API keys out of code (use env vars).

See **[CONTRIBUTING.md](./CONTRIBUTING.md)** for the full guide.

### Reporting security issues
Please **don't** open a public Issue for security problems — contact the maintainer privately instead.

---

## 📦 Deployment

CI auto-deploys on push to `main` via `.github/workflows/deploy.yml` (SSH to an Ubuntu server, `pnpm build`, reload with pm2). Server secrets live in GitHub Actions secrets — none are committed.

---

## 📄 License

[MIT](./LICENSE) © 2026 Team CAIRO
