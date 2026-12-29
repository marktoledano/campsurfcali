import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Waves, LogOut, ShieldCheck } from 'lucide-react'
import { AuthGate } from '../components/AuthGate'
import { AccountMenu } from '../components/AccountMenu'
import { TrackerBoard } from '../components/TrackerBoard'
import { api, type AuthUser } from '../lib/api'

export const Route = createFileRoute('/')({
  component: App,
})

function App() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    api
      .me()
      .then(setUser)
      .finally(() => setReady(true))
  }, [])

  async function signOut() {
    await api.logout()
    setUser(null)
  }

  if (!ready) return null

  return (
    <div className="relative z-10 min-h-screen">
      {user ? (
        <Dashboard user={user} onSignOut={signOut} onUserUpdated={setUser} />
      ) : (
        <AuthGate onAuthenticated={setUser} />
      )}
      <Footer />
    </div>
  )
}

/* ------------------------------------------------------------------ */

function Dashboard({
  user,
  onSignOut,
  onUserUpdated,
}: {
  user: AuthUser
  onSignOut: () => void
  onUserUpdated: (user: AuthUser) => void
}) {
  return (
    <main className="mx-auto max-w-6xl px-5 py-8 sm:py-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-ocean-deep">
          <Waves className="h-6 w-6" />
          <span className="font-display text-sm font-bold uppercase tracking-[0.28em]">
            SurfCampTrackerCali
          </span>
        </div>
        <div className="flex items-center gap-3 text-sm text-pine-soft">
          <AccountMenu user={user} onUpdated={onUserUpdated} />
          {user.isAdmin && (
            <Link
              to="/admin"
              className="flex items-center gap-1.5 rounded-lg border border-pine/12 bg-paper/70 px-3 py-1.5 font-medium transition hover:border-pine/25"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> admin
            </Link>
          )}
          <button
            onClick={onSignOut}
            className="flex items-center gap-1.5 rounded-lg border border-pine/12 bg-paper/70 px-3 py-1.5 font-medium transition hover:border-pine/25"
          >
            <LogOut className="h-3.5 w-3.5" /> log out
          </button>
        </div>
      </header>

      <TrackerBoard heading="Your trackers" />
    </main>
  )
}

function Footer() {
  return (
    <footer className="relative z-10 mx-auto max-w-6xl px-5 pb-10 pt-16">
      <div className="border-t border-pine/10 pt-6 text-xs leading-relaxed text-pine-soft">
        <p className="font-display font-bold text-pine">SurfCampTrackerCali</p>
        <p className="mt-1 max-w-2xl">
          An independent availability tracker. Not affiliated with or endorsed
          by California State Parks or ReserveCalifornia. Availability data comes
          from the public ReserveCalifornia API and all bookings and payment
          happen on the official reservecalifornia.com site.
        </p>
      </div>
    </footer>
  )
}
