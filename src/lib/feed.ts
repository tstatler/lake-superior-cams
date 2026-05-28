import { agent } from './atp'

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
