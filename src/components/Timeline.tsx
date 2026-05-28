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

interface GroupedImage {
  image: AppBskyEmbedImages.ViewImage
  /** Source post URI + index, for a stable React key. */
  key: string
  /** ISO timestamp of the source post, newest-first sorting within a group. */
  indexedAt: string
}

/** Group every post's images by alt-text description, newest image first per group. */
function groupImagesByAltText(feed: AppBskyFeedDefs.FeedViewPost[]) {
  const groups = new Map<string, GroupedImage[]>()

  for (const item of feed) {
    const images = getImages(item.post.embed)
    images.forEach((image, i) => {
      const description = altDescription(image.alt)
      const bucket = groups.get(description) ?? []
      bucket.push({ image, key: `${item.post.uri}-${i}`, indexedAt: item.post.indexedAt })
      groups.set(description, bucket)
    })
  }

  return [...groups.entries()]
    .map(([description, images]) => ({
      description,
      images: images.sort((a, b) => b.indexedAt.localeCompare(a.indexedAt)),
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
