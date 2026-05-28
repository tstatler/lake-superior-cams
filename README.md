# Lake Superior Cams

A small web client that turns the [@lake-superior.live](https://bsky.app/profile/lake-superior.live)
Bluesky feed — which posts regular webcam snapshots from around Lake Superior — into a
browsable, season-by-season time-lapse.

- **Browse views.** The home screen lists every distinct webcam view, each with a thumbnail
  of its most recent image and its location.
- **See a year at a glance.** Selecting a view builds a one-image-per-month time-lapse for the
  last 12 months, picking the frame nearest noon each month so the daylight stays consistent
  and seasonal change is what stands out.

It talks to the [AT Protocol](https://atproto.com/) (the protocol behind Bluesky) via the
official [`@atproto/api`](https://www.npmjs.com/package/@atproto/api) client.

## Stack

- **React** + **TypeScript** (strict mode), built with **Vite**
- **[TanStack Query](https://tanstack.com/query)** for data fetching and caching
- **[`@atproto/api`](https://www.npmjs.com/package/@atproto/api)** for the AT Protocol agent
- App-password authentication against `bsky.social`

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:5173 and sign in with your Bluesky handle and an
**[app password](https://bsky.app/settings/app-passwords)** (not your account password).

> Login is currently required because the client authenticates the AT Protocol agent before
> fetching. The feed itself is public, so moving to anonymous/public reads is a natural future
> step.

## Scripts

- `npm run dev` — start the dev server (http://localhost:5173)
- `npm run build` — type-check and produce a production build in `dist/`
- `npm run preview` — serve the production build locally
- `npm run lint` — run ESLint

## How it works

The feed is dense — each webcam view is posted roughly every ~14 hours and the author feed is
strictly time-ordered, so paging back a full year from the present would take ~170 requests.
Instead the client exploits the fact that the AT Protocol cursor is a timestamp:

- `src/lib/feed.ts` — `getMonthlyTimelapse()` jumps the cursor straight to the middle of each
  of the last 12 months (one request apiece, run in parallel), then keeps the frame nearest
  noon for that view in each month. ~12 requests instead of ~170.
- `src/lib/posts.ts` — shared parsing: pulls images out of a post's embed, derives the
  **view description** from the image's alt text (the stable part before the first `//`), the
  **location** from the post text, and the **capture timestamp** from the alt text.
- `src/lib/atp.ts` — the single centralized AT Protocol agent (login, session persistence to
  `localStorage`, resume on boot).
- `src/components/Timeline.tsx` — the two screens: the view index and a selected view's
  monthly time-lapse.

### Grouping

Posts are grouped by the **alt-text view description** (e.g. *"View looking SE through the
Duluth Harbor Basin…"*) rather than by city, because a single place can have several distinct
cameras. The description is byte-stable across months, so exact-match keying reliably pulls one
frame per month for the same view.

## Project layout

```
src/
  lib/
    atp.ts     # centralized AT Protocol agent + session handling
    feed.ts    # data layer: author feed + monthly time-lapse fetch
    posts.ts   # shared post/alt-text parsing
    queryClient.ts
  hooks/
    useSession.ts
  components/
    LoginForm.tsx
    Timeline.tsx
```

## Notes

- Bluesky's AppView enforces per-IP and per-user rate limits; the monthly fetch is bounded to
  ~12 parallel requests per view to stay well within them.
- The client currently targets the Bluesky-hosted PDS (`bsky.social`). Supporting third-party
  PDSes would mean resolving a user's PDS from their handle/DID before login.
