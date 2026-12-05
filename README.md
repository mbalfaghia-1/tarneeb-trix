# Tarneeb · Trix · Trix Complex

A card-game app (web + mobile, AI + online) for **Tarneeb**, **Trix**, and **Trix Complex**.
Built as a TypeScript monorepo around a pure, framework-agnostic rules engine.

> Design sources live alongside this code: `Tarneeb game rules.docx`, `Trix Game Rules.docx`,
> `Tarneeb situations.docx`, `Trix use cases.docx`, `Trix complex use cases.docx`, the
> `Images/` mockups, and `Tarneeb_Trix_Rules_and_Strategy.pdf` (the consolidated rules +
> bot-strategy contract). **The rules doc is the authoritative build contract.**

## Architecture

```
packages/
  engine/   Pure TypeScript, zero dependencies. Cards, deal, and the full
            Tarneeb + Trix/Trix Complex state machines (bidding/contracts →
            trump/avoidance → trick play or shedding → scoring).
            One source of truth for the rules; reused by UI, AI, and server.
  ai/       Rule-based bots: Tarneeb's B1 / T1–T11 / D1–D2 playbook (card
            counting, void inference, trump drawing, partnership signals) and
            a matching Trix playbook (avoidance play + shedding tactics).
  room/     Transport-agnostic multiplayer room: wraps an engine game with
            seats/bots, redacted per-seat views, and the paced online-play
            driver. The shared client/server wire protocol also lives here.
apps/
  web/      React + TypeScript (Vite). Responsive table UI, PWA-installable,
            single-player vs bots and online multiplayer, sign-in + rankings,
            Arabic/English with RTL.
  server/   Node + WebSockets for online multiplayer: lobby/matchmaking,
            auth (Google + email/password), rankings.
  mobile/   (later) Expo / React Native, reusing engine + shared React code —
            not started.
```

## Roadmap

1. **Tarneeb vs AI (single-player), end-to-end** ← playable
   - [x] Engine: cards, deterministic shuffle, bidding, trump, trick play, scoring
   - [x] Web UI: table, hand, bidding & trump modals, scoreboard, hand/game overlays (Arabic + English, RTL)
   - [x] AI: full playbook — B1 bidding + T1–T11 / D1–D2 play on a card-counting /
     void-inference / outstanding-card layer (`packages/ai`: `knowledge.ts` + `play.ts`).
     Wins 100% vs random over 200 games; unit-tested per tactic.
2. [x] **Trix + Trix Complex**, single-player vs AI — regular/kingdoms/contracts
   (King of Hearts, Diamonds, Queens, Collection, shedding), individual & partnership
   scoring, a Trix-specific bot playbook, and a "claim" to end an avoidance deal early
   once every legal continuation is proven (by exhaustive search) to reach the same score.
3. [x] **Online multiplayer** (`apps/server` + `packages/room`) — create/join a table
   by code or public quick-match, both games, a per-turn bot-takeover timer so a stalled
   human never stalls the table, and a reconnect/disconnect flow (auto-reconnect with
   backoff, a non-blocking "reconnecting" banner, a per-seat offline indicator — seats
   are never reassigned, so a reconnect always restores your seat).
4. **Hardening the online path** — no end-to-end test drives a full multiplayer game
   over real sockets yet (lobby/auth/room are unit-tested in isolation); add one.
5. Mobile app packaging — not started.

## Where the code lives

- **Working repo (source of truth): `C:\Projects\tarneeb-trix`** — outside Google
  Drive, because `npm install`/builds generate tens of thousands of files in
  `node_modules` that Drive's sync client locks (causing `EBADF`/`ENOTEMPTY`).
- **Drive mirror: `G:\My Drive\Projects\Card Game app\tarneeb-trix`** — a
  code-only copy for backup/access, kept in sync by `scripts/sync-to-drive.ps1`
  (it excludes `node_modules`, `dist`, `coverage`, `.git`). Design docs + `Images/`
  stay in the `Card Game app` root. **Always edit in the C:\ repo, then sync.**

```powershell
# After making changes, mirror the repo to Drive:
powershell -File C:\Projects\tarneeb-trix\scripts\sync-to-drive.ps1
```

## Prerequisites

- **Node.js** is installed at `C:\Program Files\nodejs` (v24). If `node`/`npm`
  aren't found in a shell, that shell just hasn't picked up PATH — prepend it:
  `$env:Path = "C:\Program Files\nodejs;" + $env:Path`.

## Getting started

```bash
npm install                            # install workspace dev deps (from C:\Projects\tarneeb-trix)
npm run dev -w @tarneeb/web            # play vs bots (Tarneeb/Trix/Trix Complex) at http://localhost:5173
npm test                               # engine test suite only (Vitest) — see package.json
npm test --workspaces --if-present     # every workspace's tests (engine, ai, room, server)
npm run typecheck                      # type-check all workspaces
npm run build                          # production build of the web app
```

You play the bottom seat; the other three are bots. For Tarneeb: bid or pass, name
trump if you win the bid, then click a highlighted card to play. For Trix: the
"king" picks a contract each deal, then play or double as the contract calls for.
Toggle Arabic/English from the top bar.

To try online multiplayer locally, also run the game server (separate terminal):

```bash
npm run build -w @tarneeb/server
node apps/server/dist/server.js   # listens on ws://localhost:8787 by default
```

## Engine quick tour

```ts
import { createGame, applyAction, getLegalActions } from '@tarneeb/engine';

let state = createGame({ seed: 42 });        // deals hand 0, phase 'bidding'
const actions = getLegalActions(state);       // legal actions for the seat on turn
state = applyAction(state, actions[0]);       // pure reducer: (state, action) -> state
```

`applyAction` is a pure function and throws on illegal moves (the engine is
authoritative). UI and bots both drive the game only through `getLegalActions` +
`applyAction`, so the rules can never be bypassed.

## Notes / rule assumptions

- Play and the deal rotate **counter-clockwise** (to the right); `nextSeat(s) = (s+1)%4`.
  Partners face each other: team 0 = seats 0 & 2, team 1 = seats 1 & 3.
- **All-pass in bidding → throw-in / redeal**, with the deal moving one seat right.
  (The rules doc doesn't specify the all-pass case; this is the chosen convention —
  flag if you'd prefer a forced minimum bid on the dealer instead.)
- Game ends when a team reaches a cumulative **31+**.
