import {
  AppBskyEmbedImages,
  AppBskyEmbedRecordWithMedia,
  AppBskyFeedDefs,
  AppBskyFeedPost,
} from '@atproto/api'

// Shared helpers for turning raw feed posts into the shape the UI needs.

// Pull rendered image views out of a post's hydrated embed, if any.
// Images can be a top-level images embed or nested under recordWithMedia.
export function getImages(
  embed: AppBskyFeedDefs.PostView['embed'],
): AppBskyEmbedImages.ViewImage[] {
  if (AppBskyEmbedImages.isView(embed)) return embed.images
  if (AppBskyEmbedRecordWithMedia.isView(embed) && AppBskyEmbedImages.isView(embed.media)) {
    return embed.media.images
  }
  return []
}

// Post text is "Current* conditions near <LOCATION>:" — the location names the place.
const LOCATION_RE = /near\s+(.+?):/i
export const UNKNOWN_LOCATION = 'Unknown location'

export function postLocation(post: AppBskyFeedDefs.PostView): string {
  const text =
    AppBskyFeedPost.isRecord(post.record) && typeof post.record.text === 'string'
      ? post.record.text
      : ''
  return text.match(LOCATION_RE)?.[1]?.trim() || UNKNOWN_LOCATION
}

// Alt text is "<view description> // Image captured at: ... // source // weather".
// The leading description (part [0]) identifies a specific webcam view and is
// our grouping key for the location list.
const ALT_DIVIDER = ' // '
export const UNLABELED = 'Unlabeled view'

export function altDescription(alt: string): string {
  return alt.split(ALT_DIVIDER)[0]?.trim() || UNLABELED
}

// Alt text embeds the capture time as "Image captured at: 2026-05-28 15:18:03 UTC".
// The "YYYY-MM-DD HH:MM:SS" stamp sorts chronologically as a string.
const CAPTURE_RE = /Image captured at:\s*(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/i

export function captureStamp(alt: string, fallbackISO: string): string {
  const match = alt.match(CAPTURE_RE)?.[1]
  return match ?? fallbackISO.replace('T', ' ').slice(0, 19)
}

/** Hours away from noon — used to pick a consistent daylight frame. */
export function noonDistance(stamp: string): number {
  const hour = Number(stamp.slice(11, 13))
  return Number.isNaN(hour) ? 24 : Math.abs(hour - 12)
}

export interface Entry {
  uri: string
  location: string
  /** Alt-text view description (part [0]) — the webcam-view grouping key. */
  description: string
  image: AppBskyEmbedImages.ViewImage
  /** "YYYY-MM-DD HH:MM:SS" capture time. */
  stamp: string
}

/** One entry per post (using its first image), tagged with view + location + capture time. */
export function toEntry(item: AppBskyFeedDefs.FeedViewPost): Entry | null {
  const image = getImages(item.post.embed)[0]
  if (!image) return null
  return {
    uri: item.post.uri,
    location: postLocation(item.post),
    description: altDescription(image.alt),
    image,
    stamp: captureStamp(image.alt, item.post.indexedAt),
  }
}
