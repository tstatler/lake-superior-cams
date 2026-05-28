import { useInfiniteQuery } from '@tanstack/react-query'
import {
  AppBskyEmbedImages,
  AppBskyEmbedRecordWithMedia,
  AppBskyFeedDefs,
} from '@atproto/api'
import { getAuthorFeed } from '../lib/feed'

// Pull rendered image views out of a post's hydrated embed, if any.
// Images can be a top-level images embed or nested under recordWithMedia.
function getImages(embed: AppBskyFeedDefs.PostView['embed']): AppBskyEmbedImages.ViewImage[] {
  if (AppBskyEmbedImages.isView(embed)) return embed.images
  if (AppBskyEmbedRecordWithMedia.isView(embed) && AppBskyEmbedImages.isView(embed.media)) {
    return embed.media.images
  }
  return []
}

// Alt text is "<stable view description> // Image captured at: ... // <weather>".
// The leading description (location + view direction) is what repeats across
// snapshots of the same webcam; the metadata after the first divider changes
// every post. Group on the description so repeated views cluster together.
const ALT_DIVIDER = ' // '
const UNLABELED = 'Unlabeled'

function altDescription(alt: string): string {
  const description = alt.split(ALT_DIVIDER)[0]?.trim()
  return description || UNLABELED
}

// Alt text embeds the capture time as "Image captured at: 2026-05-28 15:18:03 UTC".
// We grab that "YYYY-MM-DD HH:MM:SS" stamp — it sorts chronologically as a
// string and is what we want to label each image with, so the group reads as
// a time series. Falls back to the post's indexedAt when absent.
const CAPTURE_RE = /Image captured at:\s*(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/i

function captureStamp(alt: string, fallbackISO: string): string {
  const match = alt.match(CAPTURE_RE)?.[1]
  // Normalize the ISO fallback to the same "YYYY-MM-DD HH:MM:SS" shape so the
  // two formats sort consistently against each other within a group.
  return match ?? fallbackISO.replace('T', ' ').slice(0, 19)
}

interface GroupedImage {
  image: AppBskyEmbedImages.ViewImage
  /** Source post URI + index, for a stable React key. */
  key: string
  /** "YYYY-MM-DD HH:MM:SS" capture time — sortable and displayable. */
  stamp: string
}

/** Hours away from local noon — used to pick a consistent daylight frame per day. */
function noonDistance(stamp: string): number {
  const hour = Number(stamp.slice(11, 13))
  return Number.isNaN(hour) ? 24 : Math.abs(hour - 12)
}

/**
 * Down-sample to one image per UTC calendar day, keeping the frame nearest noon
 * so the resulting time-lapse uses consistent daylight across days. Returns the
 * kept frames oldest-to-newest.
 */
function oneImagePerDay(images: GroupedImage[]): GroupedImage[] {
  const byDay = new Map<string, GroupedImage>()
  for (const img of images) {
    const day = img.stamp.slice(0, 10)
    const current = byDay.get(day)
    if (!current || noonDistance(img.stamp) < noonDistance(current.stamp)) {
      byDay.set(day, img)
    }
  }
  return [...byDay.values()].sort((a, b) => a.stamp.localeCompare(b.stamp))
}

/**
 * Group every post's images by alt-text description (a fixed webcam view), then
 * down-sample each group to one frame per day so it reads as a seasonal
 * time-lapse of that one spot rather than thousands of intra-day snapshots.
 */
function groupImagesByAltText(feed: AppBskyFeedDefs.FeedViewPost[]) {
  const groups = new Map<string, GroupedImage[]>()

  for (const item of feed) {
    const images = getImages(item.post.embed)
    images.forEach((image, i) => {
      const description = altDescription(image.alt)
      const bucket = groups.get(description) ?? []
      bucket.push({
        image,
        key: `${item.post.uri}-${i}`,
        stamp: captureStamp(image.alt, item.post.indexedAt),
      })
      groups.set(description, bucket)
    })
  }

  return [...groups.entries()]
    .map(([description, images]) => ({
      description,
      images: oneImagePerDay(images),
    }))
    .sort((a, b) => a.description.localeCompare(b.description))
}

// Only show posts from this one account.
const FEED_ACTOR = 'lake-superior.live'

export function Timeline() {
  const { data, isLoading, isError, error, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: ['author-feed', FEED_ACTOR],
      queryFn: ({ pageParam }) => getAuthorFeed(FEED_ACTOR, pageParam),
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (lastPage) => lastPage.cursor,
    })

  if (isLoading) return <p className="status">Loading timeline…</p>
  if (isError) {
    return <p className="status error">Failed to load timeline: {(error as Error).message}</p>
  }

  // Author feeds include reposts (other people's posts). Drop those so we
  // only group images authored by FEED_ACTOR. Flatten across loaded pages.
  const posts = (data?.pages.flatMap((page) => page.feed) ?? []).filter((item) => !item.reason)
  const groups = groupImagesByAltText(posts)

  if (groups.length === 0) {
    return <p className="status">No images to show yet.</p>
  }

  return (
    <div className="timeline">
      {groups.map((group) => (
        <section key={group.description} className="location-group">
          <h2 className="location-heading">
            {group.description} <span className="location-count">({group.images.length})</span>
          </h2>
          <div className="post-images">
            {group.images.map(({ image, key, stamp }) => (
              <figure key={key} className="timelapse-frame">
                <a href={image.fullsize} target="_blank" rel="noreferrer">
                  <img className="post-image" src={image.thumb} alt={image.alt} loading="lazy" />
                </a>
                <figcaption className="capture-stamp">{stamp.slice(0, 10)}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
      {hasNextPage && (
        <button
          className="load-more"
          onClick={() => fetchNextPage()}
          disabled={isFetchingNextPage}
        >
          {isFetchingNextPage ? 'Loading…' : 'Load more'}
        </button>
      )}
    </div>
  )
}
