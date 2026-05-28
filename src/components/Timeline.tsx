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

/**
 * Shorten a location to just the place (dropping the ", ST" suffix) when that
 * short form is unambiguous. "Grand Marais" exists in both MN and MI, so those
 * keep their state.
 */
function makeAbbreviator(locations: string[]): (location: string) => string {
  const place = (l: string) => l.split(',')[0]!.trim()
  const counts = new Map<string, number>()
  for (const l of locations) counts.set(place(l), (counts.get(place(l)) ?? 0) + 1)
  return (l) => ((counts.get(place(l)) ?? 0) > 1 ? l : place(l))
}

function LocationIndex({ onSelect }: { onSelect: (location: string) => void }) {
  // One page is plenty to enumerate locations — each appears several times in
  // 100 posts.
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['feed-head', FEED_ACTOR],
    queryFn: () => getAuthorFeed(FEED_ACTOR, undefined, 100),
  })

  const locations = useMemo(() => {
    const entries = (data?.feed ?? [])
      .filter((item) => !item.reason)
      .map(toEntry)
      .filter((e): e is Entry => e !== null)
    const set = new Set(entries.map((e) => e.location))
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [data])

  const abbreviate = useMemo(() => makeAbbreviator(locations), [locations])

  if (isLoading) return <p className="status">Loading…</p>
  if (isError) {
    return <p className="status error">Failed to load feed: {(error as Error).message}</p>
  }
  if (locations.length === 0) {
    return <p className="status">No locations to show yet.</p>
  }

  return (
    <ul className="location-list">
      {locations.map((location) => (
        <li key={location}>
          <button className="location-item" onClick={() => onSelect(location)}>
            <span className="location-name">{abbreviate(location)}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function LocationTimelapse({ location, onBack }: { location: string; onBack: () => void }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['monthly', FEED_ACTOR, location],
    queryFn: () => getMonthlyTimelapse(FEED_ACTOR, location, lastTwelveMonths()),
  })

  return (
    <div>
      <button className="back" onClick={onBack}>
        ← All locations
      </button>
      <h2 className="location-heading">{location}</h2>
      {isLoading && <p className="status">Building the past year…</p>}
      {isError && (
        <p className="status error">Failed to load history: {(error as Error).message}</p>
      )}
      {data && data.length === 0 && (
        <p className="status">No images found for this location.</p>
      )}
      {data && data.length > 0 && (
        <div className="post-images">
          {data.map(({ uri, image, stamp }) => (
            <figure key={uri} className="timelapse-frame">
              <a href={image.fullsize} target="_blank" rel="noreferrer">
                <img className="post-image" src={image.thumb} alt={image.alt} loading="lazy" />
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
        <LocationTimelapse location={selected} onBack={() => setSelected(null)} />
      ) : (
        <LocationIndex onSelect={setSelected} />
      )}
    </div>
  )
}
