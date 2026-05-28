# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Status

This repo was initialized empty. The sections below describe the **intended** stack and architecture so future Claude Code sessions can scaffold consistently. Update each section as real code lands and remove this status note once the project has shipped its first vertical slice.

## Project intent

A web frontend (browser UI) that talks to the **AT Protocol** — the federated protocol behind Bluesky. The repo name `bsky-app` refers to a Bluesky client, not the upstream `bluesky-social/social-app` codebase. Target stack:

- **Language:** TypeScript (strict mode expected)
- **Build:** Vite
- **UI:** React
- **AT Protocol SDK:** `@atproto/api` (official TypeScript client)
- **Auth:** undecided between app passwords and AT Protocol OAuth — see "Auth decision" below

## Commands

No `package.json` exists yet. Once initialized with `npm create vite@latest . -- --template react-ts` (or equivalent), the standard Vite commands apply:

- `npm run dev` — start dev server (default http://localhost:5173)
- `npm run build` — type-check + production build to `dist/`
- `npm run preview` — serve the production build locally
- `npm run lint` — only if ESLint is wired up; check `package.json` scripts

There is no test runner configured yet. When adding one, prefer **Vitest** (native Vite integration) over Jest. A single test runs via `npx vitest run path/to/file.test.ts` or `npx vitest -t "test name"`.

## Architecture notes (forward-looking)

These are conventions to follow when laying down the first modules — not descriptions of existing code.

### AT Protocol integration

- Centralize the `@atproto/api` agent in one module (e.g. `src/lib/atp.ts`). Do **not** instantiate `BskyAgent` / `AtpAgent` ad-hoc in components — sessions, refresh tokens, and PDS endpoint resolution need to be managed in one place.
- The agent's PDS host is **per-user**, not global. Bluesky's appview is `https://bsky.social` but users can be on third-party PDSes; resolve the user's PDS from their handle/DID before logging in if supporting non-Bluesky PDSes.
- Persist the session (`agent.session`) across reloads. On boot, call `agent.resumeSession(savedSession)` before any data fetch.
- Records use NSIDs (e.g. `app.bsky.feed.post`). Lexicon types from `@atproto/api` give you typed record shapes — prefer them over hand-rolled interfaces.

### Auth decision (open)

The repo has not committed to an auth strategy. Two paths:

1. **App passwords** — simplest. User enters handle + app password, `agent.login({identifier, password})` returns a session. Limitations: no scoped permissions, users must manually create app passwords in Bluesky settings.
2. **AT Protocol OAuth** — the recommended modern path for third-party web clients. Uses DPoP-bound tokens, scoped access, and a browser redirect flow. Use `@atproto/oauth-client-browser`. More setup (client metadata JSON hosted at a public URL, redirect URI registration) but it's where the ecosystem is heading.

Pick one before writing the login screen. If unsure, ask the user — don't default silently.

### React conventions

- Functional components + hooks only.
- Keep network calls out of components — wrap ATP calls in a data-layer module (e.g. `src/lib/feed.ts`, `src/lib/profile.ts`) and call them from a query layer (TanStack Query is the typical choice; pick it before the second data-fetching component is written).
- Co-locate component-specific state, lift only when shared.

### Things to flag when they come up

- **Rate limits.** Bluesky's AppView enforces per-IP and per-user rate limits. Bulk operations (fetching follower lists, scraping timelines) need backoff. Log 429s loudly during development.
- **CORS.** `bsky.social` allows browser requests, but third-party PDSes may not. If a PDS call fails from the browser with no proxy, this is the likely cause.
- **Image blobs.** Posting images means uploading to `com.atproto.repo.uploadBlob` first, then referencing the returned CID in the post record. Don't try to inline base64.

## Working in this repo

- Confirm before installing heavyweight dependencies (UI kits, state libraries, ORMs) — these are architecture decisions, not implementation details.
- When scaffolding the first time, propose the directory layout before creating it; don't lock in a structure unilaterally.
- For UI changes, run `npm run dev` and verify in a browser before claiming the change works. Type-check passing is not the same as the feature working.
