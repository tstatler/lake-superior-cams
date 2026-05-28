import { useInfiniteQuery } from '@tanstack/react-query'
import {
  AppBskyEmbedImages,
  AppBskyEmbedRecordWithMedia,
  AppBskyFeedDefs,
  AppBskyFeedPost,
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

// Post text is formatted "Current* conditions near <LOCATION>:" — pull the
// location out so we can group images by where they were taken.
const LOCATION_RE = /near\s+(.+?):/i
const UNKNOWN_LOCATION = 'Unknown location'

function parseLocation(text: string): string {
  return text.match(LOCATION_RE)?.[1]?.trim() || UNKNOWN_LOCATION
}

function getPostText(post: AppBskyFeedDefs.PostView): string {
  return AppBskyFeedPost.isRecord(post.record) && typeof post.record.text === 'string'
    ? post.record.text
    : ''
}

interface LocatedImage {
  image: AppBskyEmbedImages.ViewImage
  /** Source post URI + index, for a stable React key. */
  key: string
  /** ISO timestamp of the source post, newest-first sorting within a group. */
  indexedAt: string
}

/** Group every post's images by parsed location, newest image first per group. */
function groupImagesByLocation(feed: AppBskyFeedDefs.FeedViewPost[]) {
  const groups = new Map<string, LocatedImage[]>()

  for (const item of feed) {
    const images = getImages(item.post.embed)
    if (images.length === 0) continue
    const location = parseLocation(getPostText(item.post))
    const bucket = groups.get(location) ?? []
    images.forEach((image, i) =>
      bucket.push({ image, key: `${item.post.uri}-${i}`, indexedAt: item.post.indexedAt }),
    )
    groups.set(location, bucket)
  }

  return [...groups.entries()]
    .map(([location, images]) => ({
      location,
      images: images.sort((a, b) => b.indexedAt.localeCompare(a.indexedAt)),
    }))
    .sort((a, b) => a.location.localeCompare(b.location))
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
  const groups = groupImagesByLocation(posts)

  if (groups.length === 0) {
    return <p className="status">No images to show yet.</p>
  }

  return (
    <div className="timeline">
      {groups.map((group) => (
        <section key={group.location} className="location-group">
          <h2 className="location-heading">
            {group.location} <span className="location-count">({group.images.length})</span>
          </h2>
          <div className="post-images">
            {group.images.map(({ image, key }) => (
              <a key={key} href={image.fullsize} target="_blank" rel="noreferrer">
                <img className="post-image" src={image.thumb} alt={image.alt} loading="lazy" />
              </a>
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
