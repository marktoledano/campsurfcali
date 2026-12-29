import { useCallback, useEffect, useState } from 'react'
import { Tent } from 'lucide-react'
import { AddWatchForm } from './AddWatchForm'
import { WatchCard } from './WatchCard'
import { NotificationsFeed } from './NotificationsFeed'
import { FrequencyControl } from './FrequencyControl'
import { api, type MatchRow, type Watch } from '../lib/api'

/**
 * A user's trackers and alert feed, with add / edit / delete. Used by the
 * dashboard for the logged-in user, and by the admin console with `asUser`
 * set to manage another account's trackers.
 */
export function TrackerBoard({ heading, asUser }: { heading: string; asUser?: number }) {
  const [watches, setWatches] = useState<Watch[]>([])
  const [matches, setMatches] = useState<MatchRow[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const [w, m] = await Promise.all([api.listWatches(asUser), api.listMatches(asUser)])
      setWatches(w)
      setMatches(m)
    } catch {
      /* transient; next interval retries */
    } finally {
      setLoading(false)
    }
  }, [asUser])

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 60_000)
    return () => clearInterval(id)
  }, [refresh])

  const openCount = watches.filter((w) => w.availableCount > 0).length

  return (
    <>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-4xl font-black text-pine sm:text-5xl">{heading}</h1>
        <StatStrip watches={watches.length} open={openCount} alerts={matches.length} />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-6">
          <AddWatchForm onCreated={refresh} asUser={asUser} />

          {watches.length > 0 && (
            <FrequencyControl
              watches={watches}
              onAppliedToAll={(updated) => setWatches(updated)}
              asUser={asUser}
            />
          )}

          {loading ? (
            <div className="space-y-4">
              {[0, 1].map((i) => (
                <div key={i} className="skeleton h-40 rounded-3xl" />
              ))}
            </div>
          ) : watches.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-pine/20 bg-paper/60 px-6 py-14 text-center">
              <Tent className="mx-auto h-9 w-9 text-ocean/50" />
              <p className="mt-3 font-display text-lg font-bold text-pine">No trackers yet</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-pine-soft">
                Search a park above and pick your dates to set up your first
                availability watch.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {watches.map((w) => (
                <WatchCard
                  key={w.id}
                  watch={w}
                  asUser={asUser}
                  onChange={(updated) =>
                    setWatches((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
                  }
                  onRemove={(id) => {
                    setWatches((prev) => prev.filter((x) => x.id !== id))
                    refresh()
                  }}
                  onCloned={(created) => setWatches((prev) => [created, ...prev])}
                />
              ))}
            </div>
          )}
        </div>

        <div className="lg:sticky lg:top-8 lg:self-start">
          <NotificationsFeed matches={matches} />
        </div>
      </div>
    </>
  )
}

function StatStrip({ watches, open, alerts }: { watches: number; open: number; alerts: number }) {
  const items = [
    { label: 'tracking', value: watches },
    { label: 'open now', value: open, accent: open > 0 },
    { label: 'alerts', value: alerts },
  ]
  return (
    <div className="flex divide-x divide-pine/10 overflow-hidden rounded-2xl border border-pine/10 bg-paper/70">
      {items.map((it) => (
        <div key={it.label} className="px-5 py-2.5 text-center">
          <div className={`font-display text-2xl font-black ${it.accent ? 'text-ocean' : 'text-pine'}`}>
            {it.value}
          </div>
          <div className="text-[11px] uppercase tracking-wider text-pine-soft">{it.label}</div>
        </div>
      ))}
    </div>
  )
}
