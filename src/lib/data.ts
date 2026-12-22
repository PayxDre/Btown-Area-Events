import raw from "../../data/events.json";
import type { StoredEvent } from "./ingest";
import type { EventView } from "./types";

const all = raw as unknown as StoredEvent[];
/** Everything public that isn't over at build time. The browser trims further as time passes. */
export const listPublished = (): EventView[] => {
  const now = Date.now();
  return all.filter((e) => e.publishState === "published" && (e.isStanding || +new Date(e.endTime ?? e.startTime!) > now - (e.endTime ? 0 : 86400_000)))
    .sort((a, b) => (a.startTime ?? "").localeCompare(b.startTime ?? "")).map((e) => {
      const { publishState, lockedFields, createdAt, updatedAt, ...view } = e;
      void publishState; void lockedFields; void createdAt; void updatedAt;
      return view;
    });
};
export const getPublished = (slug: string) => listPublished().find((e) => e.slug === slug) ?? null;
