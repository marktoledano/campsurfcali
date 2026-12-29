// Typed client for the SurfCampTrackerCali API routes.

export type AvailableUnit = {
  unitId: number
  unitName: string
  dates: string[]
}

export type DateRange = {
  startDate: string
  endDate: string
}

export type DateMode = 'fixed' | 'recurring'

export type Watch = {
  id: number
  email: string
  parkName: string
  facilityName: string
  placeId: number
  facilityId: number
  parkUrl: string | null
  dateRanges: DateRange[]
  dateMode: DateMode
  recurringStartDay: number | null
  recurringNights: number | null
  minNights: number
  siteFilter: string | null
  adaOnly: boolean
  autoBook: boolean
  active: boolean
  checkFrequencyMinutes: number
  scheduleMode: 'interval' | 'daily'
  dailyCheckTime: string | null
  lastCheckedAt: string | null
  lastResult: string
  availableCount: number
  currentAvailability: AvailableUnit[]
  createdAt: string | null
}

export type AuthUser = {
  id: number
  username: string
  email: string
  isAdmin: boolean
  notifyImmediate: boolean
  notifyDailyDigest: boolean
  notifyDailySites: boolean
  dailySitesTime: string
  createdAt: string | null
}

export type AdminUserRow = AuthUser & { trackerCount: number }

export type ParkResult = {
  placeId: number
  name: string
  latitude: number | null
  longitude: number | null
}

export type FacilityResult = {
  facilityId: number
  name: string
  allowWebBooking: boolean
}

export type MatchRow = {
  id: number
  unitName: string
  dates: string[]
  bookingUrl: string
  autoBook: boolean
  notifyChannel: string | null
  createdAt: string | null
  parkName: string
  facilityName: string
}

export type NewWatchInput = {
  parkName: string
  facilityName: string
  placeId: number
  facilityId: number
  parkUrl?: string | null
  dateMode?: DateMode
  dateRanges?: DateRange[]
  recurringStartDay?: number
  recurringNights?: number
  minNights: number
  siteFilter: string | null
  adaOnly: boolean
  autoBook: boolean
  scheduleMode?: 'interval' | 'daily'
  checkFrequencyMinutes?: number
  dailyCheckTime?: string
}

async function json<T>(resOrPromise: Response | Promise<Response>): Promise<T> {
  const res = await resOrPromise
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error((body as any).error || `Request failed (${res.status})`)
  }
  return res.json() as Promise<T>
}

/** Query suffix for admin requests made on another user's behalf. */
function asUserQuery(asUser?: number): string {
  return asUser === undefined ? '' : `?asUser=${asUser}`
}

export const api = {
  searchParks: (park: string) =>
    json<{ parks: ParkResult[] }>(
      fetch(`/api/search?park=${encodeURIComponent(park)}`),
    ).then((r) => r.parks),

  getFacilities: (placeId: number, start: string) =>
    json<{ facilities: FacilityResult[]; parkUrl: string | null }>(
      fetch(`/api/search?placeId=${placeId}&start=${start}`),
    ),

  listWatches: (asUser?: number) =>
    json<{ watches: Watch[] }>(fetch(`/api/watches${asUserQuery(asUser)}`)).then((r) => r.watches),

  createWatch: (input: NewWatchInput, asUser?: number) =>
    json<{ watch: Watch }>(
      fetch(`/api/watches${asUserQuery(asUser)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    ).then((r) => r.watch),

  patchWatch: (
    id: number,
    patch: {
      active?: boolean
      autoBook?: boolean
      adaOnly?: boolean
      siteFilter?: string | null
      minNights?: number
      dateMode?: DateMode
      dateRanges?: DateRange[]
      recurringStartDay?: number
      recurringNights?: number
      scheduleMode?: 'interval' | 'daily'
      checkFrequencyMinutes?: number
      dailyCheckTime?: string
    },
  ) =>
    json<{ watch: Watch }>(
      fetch(`/api/watches/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      }),
    ).then((r) => r.watch),

  deleteWatch: (id: number) =>
    fetch(`/api/watches/${id}`, { method: 'DELETE' }).then((res) => {
      if (!res.ok && res.status !== 204) throw new Error('Failed to delete')
    }),

  setScheduleForAll: (
    schedule:
      | { scheduleMode: 'interval'; checkFrequencyMinutes: number }
      | { scheduleMode: 'daily'; dailyCheckTime: string },
    asUser?: number,
  ) =>
    json<{ watches: Watch[] }>(
      fetch(`/api/watches${asUserQuery(asUser)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(schedule),
      }),
    ).then((r) => r.watches),

  pollNow: (watchId: number) =>
    json<{ watch: Watch }>(
      fetch('/api/poll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ watchId }),
      }),
    ).then((r) => r.watch),

  listMatches: (asUser?: number) =>
    json<{ matches: MatchRow[] }>(fetch(`/api/matches${asUserQuery(asUser)}`)).then((r) => r.matches),

  register: (input: { username: string; email: string; password: string; confirmPassword: string }) =>
    json<{ user: AuthUser }>(
      fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    ).then((r) => r.user),

  login: (input: { username: string; password: string }) =>
    json<{ user: AuthUser }>(
      fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    ).then((r) => r.user),

  logout: () => fetch('/api/auth/logout', { method: 'POST' }).then(() => {}),

  me: () => json<{ user: AuthUser | null }>(fetch('/api/auth/me')).then((r) => r.user),

  updatePreferences: (patch: {
    notifyImmediate?: boolean
    notifyDailyDigest?: boolean
    notifyDailySites?: boolean
    dailySitesTime?: string
  }) =>
    json<{ user: AuthUser }>(
      fetch('/api/auth/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      }),
    ).then((r) => r.user),

  sendAvailabilityNow: () =>
    json<{ sent: boolean }>(fetch('/api/notify/send-now', { method: 'POST' })).then((r) => r.sent),

  updateEmail: (email: string) =>
    json<{ user: AuthUser }>(
      fetch('/api/auth/email', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      }),
    ).then((r) => r.user),

  adminListUsers: () =>
    json<{ users: AdminUserRow[] }>(fetch('/api/admin/users')).then((r) => r.users),

  adminGetUser: (id: number) =>
    json<{ user: AuthUser }>(fetch(`/api/admin/users/${id}`)).then((r) => r.user),

  adminSetAdmin: (id: number, isAdmin: boolean) =>
    json<{ user: AuthUser }>(
      fetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isAdmin }),
      }),
    ).then((r) => r.user),

  adminUpdateEmail: (id: number, email: string) =>
    json<{ user: AuthUser }>(
      fetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      }),
    ).then((r) => r.user),

  adminDeleteUser: (id: number) =>
    fetch(`/api/admin/users/${id}`, { method: 'DELETE' }).then((res) => {
      if (!res.ok && res.status !== 204) throw new Error('Failed to delete user')
    }),
}

/** Compact date range formatting for display, e.g. "Aug 3 – Aug 6". */
export function formatDateRange(start: string, end: string): string {
  const fmt = (d: string) =>
    new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', {
      timeZone: 'UTC',
      month: 'short',
      day: 'numeric',
    })
  return `${fmt(start)} – ${fmt(end)}`
}

export function nightsBetween(start: string, end: string): number {
  const a = new Date(start + 'T00:00:00Z').getTime()
  const b = new Date(end + 'T00:00:00Z').getTime()
  return Math.max(1, Math.round((b - a) / 86_400_000))
}

/** Mirrors lib/recurrence.ts's constant of the same name — see there for why 8. */
export const RECURRING_HORIZON_WEEKS = 8

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** Compact recurring-watch display, e.g. "Every Fri–Sun, rolling 8wk". */
export function formatRecurrence(startDay: number, nights: number): string {
  const endDay = (startDay + nights) % 7
  return `Every ${DAY_NAMES[startDay]}–${DAY_NAMES[endDay]}, rolling ${RECURRING_HORIZON_WEEKS}wk`
}

export const MIN_CHECK_FREQUENCY_MINUTES = 5

export type FrequencyUnit = 'minutes' | 'hours' | 'days'

/** Break a minutes value into the largest clean {value, unit} for display/editing. */
export function minutesToFrequency(minutes: number): { value: number; unit: FrequencyUnit } {
  if (minutes % 1440 === 0 && minutes >= 1440) return { value: minutes / 1440, unit: 'days' }
  if (minutes % 60 === 0 && minutes >= 60) return { value: minutes / 60, unit: 'hours' }
  return { value: minutes, unit: 'minutes' }
}

export function frequencyToMinutes(value: number, unit: FrequencyUnit): number {
  const perUnit = unit === 'days' ? 1440 : unit === 'hours' ? 60 : 1
  return Math.max(MIN_CHECK_FREQUENCY_MINUTES, Math.round(value * perUnit))
}

/** Compact display string, e.g. "every 15 min" / "every 2 hr" / "every 1 day". */
export function formatFrequency(minutes: number): string {
  const { value, unit } = minutesToFrequency(minutes)
  const label = unit === 'minutes' ? 'min' : unit === 'hours' ? 'hr' : value === 1 ? 'day' : 'days'
  return `every ${value} ${label}`
}

/** Convert a local "HH:MM" (from an <input type="time">) to UTC "HH:MM" for storage. */
export function localTimeToUtcHHMM(localHHMM: string): string {
  const [h, m] = localHHMM.split(':').map(Number)
  const d = new Date()
  d.setHours(h, m, 0, 0)
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
}

/** Convert a stored UTC "HH:MM" to local "HH:MM" for an <input type="time"> value. */
export function utcHHMMToLocalTime(utcHHMM: string): string {
  const [h, m] = utcHHMM.split(':').map(Number)
  const d = new Date()
  d.setUTCHours(h, m, 0, 0)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Human-readable local time for display, e.g. "8:00 AM", from a stored UTC "HH:MM". */
export function formatDailyTime(utcHHMM: string): string {
  const [h, m] = utcHHMM.split(':').map(Number)
  const d = new Date()
  d.setUTCHours(h, m, 0, 0)
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

/** Compact schedule display, e.g. "daily at 8:00 AM" or "every 15 min". */
export function formatSchedule(
  watch: Pick<Watch, 'scheduleMode' | 'checkFrequencyMinutes' | 'dailyCheckTime'>,
): string {
  if (watch.scheduleMode === 'daily' && watch.dailyCheckTime) {
    return `daily at ${formatDailyTime(watch.dailyCheckTime)}`
  }
  return formatFrequency(watch.checkFrequencyMinutes)
}
