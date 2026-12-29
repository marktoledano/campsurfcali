import { createFileRoute } from "@tanstack/react-router";
import { eq } from "drizzle-orm";
import { db } from "../../../db/index.js";
import { users, watches } from "../../../db/schema.js";
import { createGridCache, pollWatch } from "../../../lib/poll.js";
import { getSessionUser } from "../../../lib/auth.js";

/**
 * On-demand poll for a single watch, so users can check "right now" instead of
 * waiting for the 5-minute scheduled sweep.
 *   POST /api/poll  { "watchId": 12 }
 */
export const Route = createFileRoute("/api/poll")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const user = await getSessionUser(request);
        if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });

        const body: any = await request.json().catch(() => ({}));
        const watchId = Number(body?.watchId);
        if (Number.isNaN(watchId))
          return Response.json({ error: "watchId is required" }, { status: 400 });

        const [watch] = await db
          .select()
          .from(watches)
          .where(eq(watches.id, watchId));
        if (!watch)
          return Response.json({ error: "watch not found" }, { status: 404 });
        if (watch.userId !== user.id && !user.isAdmin)
          return Response.json({ error: "forbidden" }, { status: 403 });

        // An admin checking someone else's watch: alert emails go to the
        // owner, so follow the owner's immediate-alert preference, not the admin's.
        const owner =
          watch.userId === user.id
            ? user
            : (await db.select().from(users).where(eq(users.id, watch.userId)))[0];
        if (!owner) return Response.json({ error: "watch owner not found" }, { status: 404 });

        const { fetch: fetchGrid, wasCached } = createGridCache();
        const summary = await pollWatch(watch, new Date(), fetchGrid, wasCached, owner.notifyImmediate);
        const [refreshed] = await db
          .select()
          .from(watches)
          .where(eq(watches.id, watchId));
        return Response.json({ summary, watch: refreshed });
      },
    },
  },
});
