import { useQuery } from '@tanstack/react-query'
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

function PostView({ item }: { item: AppBskyFeedDefs.FeedViewPost }) {
  const post = item.post
  const author = post.author
  // Lexicon record type — narrow before reading post-specific fields.
  const text =
    AppBskyFeedPost.isRecord(post.record) && typeof post.record.text === 'string'
      ? post.record.text
      : ''
  const images = getImages(post.embed)

  return (
    <article className="post">
      <header>
        {author.avatar && <img className="avatar" src={author.avatar} alt="" />}
        <span className="display-name">{author.displayName ?? author.handle}</span>
        <span className="handle">@{author.handle}</span>
      </header>
      <p className="post-text">{text}</p>
      {images.length > 0 && (
        <div className="post-images">
          {images.map((img) => (
            <a key={img.fullsize} href={img.fullsize} target="_blank" rel="noreferrer">
              <img className="post-image" src={img.thumb} alt={img.alt} loading="lazy" />
            </a>
          ))}
        </div>
      )}
      <footer className="post-stats">
        <span>♻ {post.repostCount ?? 0}</span>
        <span>♡ {post.likeCount ?? 0}</span>
        <span>💬 {post.replyCount ?? 0}</span>
      </footer>
    </article>
  )
}

// Only show posts from this one account.
const FEED_ACTOR = 'lake-superior.live'

export function Timeline() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['author-feed', FEED_ACTOR],
    queryFn: () => getAuthorFeed(FEED_ACTOR),
  })

  if (isLoading) return <p className="status">Loading timeline…</p>
  if (isError) {
    return <p className="status error">Failed to load timeline: {(error as Error).message}</p>
  }

  // Author feeds include reposts (other people's posts). Drop those so we
  // only show content authored by FEED_ACTOR.
  const posts = data?.feed.filter((item) => !item.reason) ?? []

  return (
    <div className="timeline">
      {posts.map((item) => (
        <PostView key={item.post.uri} item={item} />
      ))}
    </div>
  )
}
