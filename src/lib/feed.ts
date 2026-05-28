import { agent } from './atp'
import { noonDistance, toEntry, type Entry } from './posts'

// Data-layer module: wraps ATP feed calls so components never touch the
// agent directly. Call these from the query layer (TanStack Query).

/**
 * Fetch the authenticated user's home timeline.
 * `cursor` paginates; returns the next cursor (undefined when exhausted).
 */
export async function getTimeline(cursor?: string, limit = 30) {
  const res = await agent.getTimeline({ cursor, limit })
  return {
    feed: res.data.feed,
    cursor: res.data.cursor,
  }
}

/**
 * Fetch a single account's posts. `actor` is a handle (e.g. "alice.bsky.social")
 * or DID. `cursor` paginates; returns the next cursor (undefined when exhausted).
 */
export async function getAuthorFeed(actor: string, cursor?: string, limit = 30) {
  const res = await agent.getAuthorFeed({ actor, cursor, limit })
  return {
    feed: res.data.feed,
    cursor: res.data.cursor,
  }
}

/**
 * Build a one-image-per-month time-lapse for a single webcam view (keyed by the
 * alt-text description).
 *
 * The author feed is time-ordered and dense (each view cycles roughly once
 * every ~14h), so paging back a whole year would take ~170 requests. Instead we
 * exploit the cursor being a timestamp: jump straight to the middle of each
 * target month with one request apiece (~12 total), grab that view's posts
 * landing in the month, and keep the frame nearest noon for consistent daylight.
 *
 * `months` are "YYYY-MM" strings; returns the found frames in the same order
 * (months with no matching post are simply omitted).
 */
export async function getMonthlyTimelapse(
  actor: string,
  description: string,
  months: string[],
): Promise<Entry[]> {
  const frames = await Promise.all(
    months.map(async (month) => {
      // Cursor returns posts strictly older than its timestamp, so anchoring at
      // the 16th yields posts from mid-month backwards — comfortably within the
      // month even though one page only spans ~2 days.
      const res = await agent.getAuthorFeed({
        actor,
        cursor: `${month}-16T00:00:00.000Z`,
        limit: 100,
      })
      const candidates = res.data.feed
        .filter((item) => !item.reason)
        .map(toEntry)
        .filter((e): e is Entry => e !== null)
        .filter((e) => e.description === description && e.stamp.slice(0, 7) === month)
      if (candidates.length === 0) return null
      return candidates.reduce((best, e) =>
        noonDistance(e.stamp) < noonDistance(best.stamp) ? e : best,
      )
    }),
  )
  return frames.filter((e): e is Entry => e !== null)
}
