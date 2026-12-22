import type { EventView } from "./types";
import { townOf } from "./constants";
import { dayKey } from "./time";

const STATUS: Record<string, string> = { weather_postponed: "EventPostponed", cancelled: "EventCancelled" };
export function eventJsonLd(e: EventView, site: string) {
  const url = `${site}/events/${e.slug}/`;
  return {
    "@context": "https://schema.org", "@type": "Event", name: e.title, description: e.description, url,
    startDate: e.allDay ? dayKey(e.startTime!) : e.startTime, ...(e.endTime ? { endDate: e.allDay ? dayKey(e.endTime) : e.endTime } : {}),
    eventStatus: `https://schema.org/${STATUS[e.status] ?? "EventScheduled"}`, eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", isAccessibleForFree: e.isFree,
    ...(e.imageUrl ? { image: [`${site}${e.imageUrl}`] } : {}),
    location: { "@type": "Place", name: e.venueName, address: { "@type": "PostalAddress", streetAddress: e.address.split(",")[0], addressLocality: townOf(e.town).label, addressRegion: "PA", addressCountry: "US" },
      ...(e.lat != null ? { geo: { "@type": "GeoCoordinates", latitude: e.lat, longitude: e.lng } } : {}) },
    ...(e.isFree || e.priceMin != null ? { offers: { "@type": "Offer", price: e.isFree ? 0 : e.priceMin, priceCurrency: "USD", url: e.sourceUrl ?? url, availability: `https://schema.org/${e.ticketStatus === "sold_out" || e.status === "sold_out" ? "SoldOut" : e.ticketStatus === "limited" ? "LimitedAvailability" : "InStock"}` } } : {}),
  };
}
/** Safe inside a script tag: a title containing "</script>" cannot break out. */
export const ldString = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");
