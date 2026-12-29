import { createFileRoute } from "@tanstack/react-router";
import { desc, eq } from "drizzle-orm";
import { db } from "../../../db/index.js";
import { watches, type NewWatch, type DateRange } from "../../../db/schema.js";
import { getSessionUser, resolveActingUser } from "../../../lib/auth.js";
import { expandRecurringRanges, parseRecurrence } from "../../../lib/recurrence.js";

const MIN_CHECK_FREQUENCY_MINUTES = 5;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 *   GET   /api/watches           -> the logged-in user's watches (newest first)
 *   POST  /api/watches           -> create a watch for the logged-in user
 *   PATCH /api/watches           { scheduleMode, checkFrequencyMinutes | dailyCheckTime } -> bulk-apply to every one of the user's watches
 *
 * Admins can add `?asUser=<id>` to any of these to act on that user's trackers.
 */
export const Route = createFileRoute("/api/watches")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const me = await getSessionUser(request);
        if (!me) return Response.json({ error: "unauthorized" }, { status: 401 });
        const user = await resolveActingUser(request, me);
        if (user instanceof Response) return user;

        const rows = await db
          .select()
          .from(watches)
          .where(eq(watches.userId, user.id))
          .orderBy(desc(watches.createdAt));
        return Response.json({ watches: rows });
      },

      POST: async ({ request }) => {
        const me = await getSessionUser(request);
        if (!me) return Response.json({ error: "unauthorized" }, { status: 401 });
        const user = await resolveActingUser(request, me);
        if (user instanceof Response) return user;

        let body: any;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "invalid JSON" }, { status: 400 });
        }

        const dateMode = body.dateMode === "recurring" ? "recurring" : "fixed";

        const errors = validate(body, dateMode);
        if (errors.length) {
          return Response.json({ error: errors.join("; ") }, { status: 400 });
        }

        const schedule = parseSchedule(body);
        if ("error" in schedule) {
          return Response.json({ error: schedule.error }, { status: 400 });
        }

        let dateFields: Pick<NewWatch, "dateRanges" | "recurringStartDay" | "recurringNights">;
        if (dateMode === "recurring") {
          const recurrence = parseRecurrence(body);
          if ("error" in recurrence) {
            return Response.json({ error: recurrence.error }, { status: 400 });
          }
          dateFields = {
            dateRanges: expandRecurringRanges(recurrence.recurringStartDay, recurrence.recurringNights, new Date()),
            recurringStartDay: recurrence.recurringStartDay,
            recurringNights: recurrence.recurringNights,
          };
        } else {
          dateFields = {
            dateRanges: (body.dateRanges as any[]).map((r) => ({
              startDate: String(r.startDate),
              endDate: String(r.endDate),
            })),
            recurringStartDay: null,
            recurringNights: null,
          };
        }

        const values: NewWatch = {
          userId: user.id,
          email: user.email,
          parkName: String(body.parkName),
          facilityName: String(body.facilityName),
          placeId: Number(body.placeId),
          facilityId: Number(body.facilityId),
          parkUrl: body.parkUrl ? String(body.parkUrl) : null,
          dateMode,
          ...dateFields,
          minNights: Math.max(1, Number(body.minNights) || 1),
          siteFilter: body.siteFilter ? String(body.siteFilter).trim() : null,
          adaOnly: Boolean(body.adaOnly),
          autoBook: Boolean(body.autoBook),
          ...schedule,
        };

        const [created] = await db.insert(watches).values(values).returning();
        return Response.json({ watch: created }, { status: 201 });
      },

      PATCH: async ({ request }) => {
        const me = await getSessionUser(request);
        if (!me) return Response.json({ error: "unauthorized" }, { status: 401 });
        const user = await resolveActingUser(request, me);
        if (user instanceof Response) return user;

        const body: any = await request.json().catch(() => ({}));
        const schedule = parseSchedule(body);
        if ("error" in schedule) {
          return Response.json({ error: schedule.error }, { status: 400 });
        }

        await db
          .update(watches)
          .set({ ...schedule, lastDailyCheckDate: null })
          .where(eq(watches.userId, user.id));

        const rows = await db
          .select()
          .from(watches)
          .where(eq(watches.userId, user.id))
          .orderBy(desc(watches.createdAt));
        return Response.json({ watches: rows });
      },
    },
  },
});

function clampFrequency(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return MIN_CHECK_FREQUENCY_MINUTES;
  return Math.max(MIN_CHECK_FREQUENCY_MINUTES, Math.floor(n));
}

/** Shared parse/validate for the interval-vs-daily schedule fields (create + bulk PATCH). */
function parseSchedule(
  body: any,
):
  | { scheduleMode: "interval"; checkFrequencyMinutes: number; dailyCheckTime: null }
  | { scheduleMode: "daily"; checkFrequencyMinutes: number; dailyCheckTime: string }
  | { error: string } {
  if (body.scheduleMode === "daily") {
    const time = String(body.dailyCheckTime ?? "");
    if (!TIME_RE.test(time)) {
      return { error: "dailyCheckTime must be a 24-hour HH:MM time" };
    }
    return { scheduleMode: "daily", checkFrequencyMinutes: MIN_CHECK_FREQUENCY_MINUTES, dailyCheckTime: time };
  }
  return {
    scheduleMode: "interval",
    checkFrequencyMinutes: clampFrequency(body.checkFrequencyMinutes),
    dailyCheckTime: null,
  };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function validate(body: any, dateMode: "fixed" | "recurring"): string[] {
  const errors: string[] = [];
  if (!body?.facilityId || Number.isNaN(Number(body.facilityId)))
    errors.push("facilityId is required");
  if (!body?.placeId || Number.isNaN(Number(body.placeId)))
    errors.push("placeId is required");

  // Recurring watches derive dateRanges server-side (see parseRecurrence
  // above) instead of trusting a client-supplied list.
  if (dateMode === "recurring") return errors;

  if (!Array.isArray(body?.dateRanges) || body.dateRanges.length === 0) {
    errors.push("at least one date range is required");
    return errors;
  }
  (body.dateRanges as DateRange[]).forEach((r, i) => {
    if (!r?.startDate || !ISO_DATE.test(String(r.startDate)))
      errors.push(`date range ${i + 1}: startDate must be YYYY-MM-DD`);
    if (!r?.endDate || !ISO_DATE.test(String(r.endDate)))
      errors.push(`date range ${i + 1}: endDate must be YYYY-MM-DD`);
    if (r?.startDate && r?.endDate && String(r.endDate) <= String(r.startDate))
      errors.push(`date range ${i + 1}: endDate must be after startDate`);
  });
  return errors;
}
