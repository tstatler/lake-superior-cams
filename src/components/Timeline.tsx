import { useQuery } from '@tanstack/react-query'
import { AppBskyFeedDefs, AppBskyFeedPost } from '@atproto/api'
import { getTimeline } from '../lib/feed'

function PostView({ item }: { item: AppBskyFeedDefs.FeedViewPost }) {
  const post = item.post
  const author = post.author
  // Lexicon record type — narrow before reading post-specific fields.
  const text =
    AppBskyFeedPost.isRecord(post.record) && typeof post.record.text === 'string'
      ? post.record.text
      : ''

  return (
    <article className="post">
      <header>
        {author.avatar && <img className="avatar" src={author.avatar} alt="" />}
        <span className="display-name">{author.displayName ?? author.handle}</span>
        <span className="handle">@{author.handle}</span>
      </header>
      <p className="post-text">{text}</p>
      <footer className="post-stats">
        <span>♻ {post.repostCount ?? 0}</span>
        <span>♡ {post.likeCount ?? 0}</span>
        <span>💬 {post.replyCount ?? 0}</span>
      </footer>
    </article>
  )
}

export function Timeline() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['timeline'],
    queryFn: () => getTimeline(),
  })

  if (isLoading) return <p className="status">Loading timeline…</p>
  if (isError) {
    return <p className="status error">Failed to load timeline: {(error as Error).message}</p>
  }

  return (
    <div className="timeline">
      {data?.feed.map((item) => (
        <PostView key={`${item.post.uri}-${item.reason?.$type ?? 'post'}`} item={item} />
      ))}
    </div>
  )
}
