import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ArrowLeft, ShieldCheck, Waves } from 'lucide-react'
import { TrackerBoard } from '../components/TrackerBoard'
import { api, type AuthUser } from '../lib/api'

export const Route = createFileRoute('/admin_/users/$userId')({
  component: AdminUserTrackers,
})

/** Admin view of one account's trackers, with full add / edit / delete. */
function AdminUserTrackers() {
  const { userId } = Route.useParams()
  const id = Number(userId)
  const navigate = useNavigate()
  const [me, setMe] = useState<AuthUser | null | undefined>(undefined)
  const [target, setTarget] = useState<AuthUser | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.me().then(setMe)
  }, [])

  useEffect(() => {
    if (me === undefined) return
    if (!me || !me.isAdmin) {
      navigate({ to: '/' })
      return
    }
    api
      .adminGetUser(id)
      .then(setTarget)
      .catch((e) => setError((e as Error).message))
  }, [me, id, navigate])

  if (!me || !me.isAdmin) return null

  const isSelf = target?.id === me.id

  return (
    <main className="relative z-10 mx-auto max-w-6xl px-5 py-8 sm:py-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-ocean-deep">
          <Waves className="h-6 w-6" />
          <span className="font-display text-sm font-bold uppercase tracking-[0.28em]">
            SurfCampTrackerCali
          </span>
        </div>
        <Link
          to="/admin"
          className="flex items-center gap-1.5 rounded-lg border border-pine/12 bg-paper/70 px-3 py-1.5 text-sm font-medium text-pine-soft transition hover:border-pine/25"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> back to admin console
        </Link>
      </header>

      {error ? (
        <p className="mt-8 rounded-xl bg-clay/10 px-4 py-3 text-sm font-medium text-clay">{error}</p>
      ) : target ? (
        <>
          {!isSelf && (
            <div className="mt-8 flex items-start gap-2.5 rounded-2xl border border-ocean/20 bg-ocean/5 px-4 py-3 text-sm text-pine">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ocean" />
              <p>
                You're managing <span className="font-semibold">{target.username}</span>'s trackers as an
                admin. Changes apply to their account, and alert emails go to{' '}
                <span className="font-semibold">{target.email}</span>.
              </p>
            </div>
          )}
          <TrackerBoard
            heading={isSelf ? 'Your trackers' : `${target.username}'s trackers`}
            asUser={target.id}
          />
        </>
      ) : null}
    </main>
  )
}
