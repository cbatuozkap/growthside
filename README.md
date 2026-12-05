# GrowthSide

Open-source, 0\$-cost autonomous promotion & growth engine.

## Architecture (Planned)
- `brand/` — Brand packs (visual tokens, voice constitution, anti-slop guardrails, product context).
- `packages/studio/` — Programmatic video studio (Remotion + React + TypeScript + audio synthesis).
- `packages/brain/` — Provider-agnostic LLM planner, two-stage anti-slop critic, calm Playbook weights, trend scanner.
- `packages/publishers/` — Platform adapters (YouTube Data & Analytics API first; Instagram & TikTok ready).
- `apps/panel/` — Next.js + PWA Command Center.
- `.github/workflows/` — 24/7 zero-cost GitHub Actions scheduler.

## Phase 1: Studio Quality Proof
```bash
npm install
npm run studio:audio
npm run studio:render:showcase
```
