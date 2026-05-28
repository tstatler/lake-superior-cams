import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getAuthorFeed, getMonthlyTimelapse } from '../lib/feed'
import { toEntry, type Entry } from '../lib/posts'

const FEED_ACTOR = 'lake-superior.live'
const MONTHS_IN_YEAR = 12

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

/** "2026-05-28 15:18:03" -> "May 2026". */
function formatMonth(stamp: string): string {
  const year = stamp.slice(0, 4)
  const month = Number(stamp.slice(5, 7))
  return `${MONTH_NAMES[month - 1] ?? '???'} ${year}`
}

/** The last 12 months ending with the current month, oldest first, as "YYYY-MM". */
function lastTwelveMonths(): string[] {
  const now = new Date()
  const months: string[] = []
  for (let i = MONTHS_IN_YEAR - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
    months.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`)
  }
  return months
}

function LocationIndex({ onSelect }: { onSelect: (description: string) => void }) {
  // One page is plenty to enumerate views — each appears several times in 100 posts.
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['feed-head', FEED_ACTOR],
    queryFn: () => getAuthorFeed(FEED_ACTOR, undefined, 100),
  })

  // One list entry per distinct alt-text view description, tagged with its
  // location and sorted by location so a place's views sit together. The feed
  // is newest-first, so the first entry seen per description is its most recent
  // image — used as the thumbnail.
  const views = useMemo(() => {
    const byDescription = new Map<string, { location: string; thumb: string; alt: string }>()
    for (const item of data?.feed ?? []) {
      if (item.reason) continue
      const entry: Entry | null = toEntry(item)
      if (entry && !byDescription.has(entry.description)) {
        byDescription.set(entry.description, {
          location: entry.location,
          thumb: entry.image.thumb,
          alt: entry.image.alt,
        })
      }
    }
    return [...byDescription.entries()]
      .map(([description, info]) => ({ description, ...info }))
      .sort(
        (a, b) =>
          a.location.localeCompare(b.location) || a.description.localeCompare(b.description),
      )
  }, [data])

  if (isLoading) return <p className="status">Loading…</p>
  if (isError) {
    return <p className="status error">Failed to load feed: {(error as Error).message}</p>
  }
  if (views.length === 0) {
    return <p className="status">No views to show yet.</p>
  }

  return (
    <ul className="location-grid">
      {views.map(({ description, location, thumb, alt }) => (
        <li key={description}>
          <button className="location-card" onClick={() => onSelect(description)} title={alt}>
            <img className="location-thumb" src={thumb} alt={alt} loading="lazy" />
            <span className="location-text">
              <span className="location-name">{description}</span>
              <span className="location-sub">{location}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function LocationTimelapse({
  description,
  onBack,
}: {
  description: string
  onBack: () => void
}) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['monthly', FEED_ACTOR, description],
    queryFn: () => getMonthlyTimelapse(FEED_ACTOR, description, lastTwelveMonths()),
  })

  return (
    <div>
      <button className="back" onClick={onBack}>
        ← All views
      </button>
      <h2 className="location-heading">{description}</h2>
      {isLoading && <p className="status">Building the past year…</p>}
      {isError && (
        <p className="status error">Failed to load history: {(error as Error).message}</p>
      )}
      {data && data.length === 0 && <p className="status">No images found for this view.</p>}
      {data && data.length > 0 && (
        <div className="post-images">
          {data.map(({ uri, image, stamp }) => (
            <figure key={uri} className="timelapse-frame">
              <a href={image.fullsize} target="_blank" rel="noreferrer">
                <img
                  className="post-image"
                  src={image.thumb}
                  alt={image.alt}
                  title={image.alt}
                  loading="lazy"
                />
              </a>
              <figcaption className="capture-stamp">{formatMonth(stamp)}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  )
}

export function Timeline() {
  const [selected, setSelected] = useState<string | null>(null)

  return (
    <div className="timeline">
      {selected ? (
        <LocationTimelapse description={selected} onBack={() => setSelected(null)} />
      ) : (
        <LocationIndex onSelect={setSelected} />
      )}
    </div>
  )
}
