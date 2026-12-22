export const TOWNS = [
  { id: "boyertown", label: "Boyertown", zip: "19512", color: "#b3362a", lat: 40.3337, lng: -75.6374 },
  { id: "gilbertsville", label: "Gilbertsville", zip: "19525", color: "#2b7348", lat: 40.3201, lng: -75.6102 },
  { id: "pottstown", label: "Pottstown", zip: "19464", color: "#245a9c", lat: 40.2454, lng: -75.6496 },
] as const;
export type TownId = (typeof TOWNS)[number]["id"];
export const TOWN_IDS = TOWNS.map((t) => t.id) as [TownId, ...TownId[]];
export const townOf = (id: string) => TOWNS.find((t) => t.id === id) ?? TOWNS[0];

export const DATE_PRESETS = [
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
  { id: "weekend", label: "This Weekend" },
  { id: "week", label: "This Week" },
  { id: "next-weekend", label: "Next Weekend" },
] as const;

export const TIME_WINDOWS = [
  { id: "morning", label: "Morning", hint: "Before 1 PM" },
  { id: "early-afternoon", label: "Early Afternoon", hint: "1–3 PM" },
  { id: "late-afternoon", label: "Late Afternoon", hint: "3–6 PM" },
  { id: "evening", label: "Evening", hint: "6 PM+" },
  { id: "flexible", label: "All Day / Flexible", hint: "Drop in" },
] as const;

export const AGE_GROUPS = [
  { id: "toddlers", label: "Toddlers (0-3)" },
  { id: "preschool", label: "Preschool (3-5)" },
  { id: "elementary", label: "Elementary (6-10)" },
  { id: "tweens-teens", label: "Tweens & Teens" },
  { id: "all-ages", label: "All Ages / Family" },
  { id: "adults", label: "Adults / Date Night" },
  { id: "dog-friendly", label: "Dog-Friendly" },
] as const;

export const SETTINGS = [
  { id: "indoor", label: "Indoor" },
  { id: "outdoor", label: "Outdoor" },
  { id: "covered", label: "Indoor/Outdoor (Covered)" },
] as const;

export const COSTS = [
  { id: "free", label: "Free" },
  { id: "under15", label: "Under $15" },
  { id: "paid", label: "Paid / Ticketed" },
  { id: "walk-in", label: "Walk-In Friendly" },
  { id: "advance", label: "Advance Tickets / Registration" },
  { id: "sell-out", label: "Sell-Out Risk / Limited" },
] as const;

export const CATEGORIES = [
  { id: "festivals", label: "Festivals & Community Days" },
  { id: "live-music", label: "Live Music" },
  { id: "shows", label: "Comedy, Shows & Dancing" },
  { id: "crafts", label: "Crafts & Hands-On" },
  { id: "play", label: "Face Painting / Bounce Houses / Play" },
  { id: "trains-rides", label: "Trains & Rides" },
  { id: "fire-company", label: "Fire Company & Local Traditions" },
  { id: "farms-markets", label: "Farms & Local Markets" },
  { id: "museums", label: "Museums & Discovery" },
  { id: "food-family", label: "Food & Dining (Kid-Friendly)" },
  { id: "food-adult", label: "Breweries & Dining (Adult)" },
  { id: "parks", label: "Parks, Trails & Splash/Play" },
  { id: "seasonal", label: "Seasonal & Holiday" },
  { id: "sensory", label: "Sensory-Friendly" },
  { id: "youth-sports", label: "Youth Sports & Rec" },
  { id: "library", label: "Libraries & Storytimes" },
] as const;

export const TICKET_STATUSES = [
  { id: "walk_in", label: "Walk-in" },
  { id: "available", label: "Tickets available" },
  { id: "advance_required", label: "Advance tickets / registration" },
  { id: "limited", label: "Limited spots" },
  { id: "sold_out", label: "Sold out" },
] as const;

export const STATUSES = [
  { id: "confirmed", label: "Confirmed" },
  { id: "check_source", label: "Check Source" },
  { id: "sold_out", label: "Sold Out" },
  { id: "weather_postponed", label: "Weather Postponed" },
  { id: "cancelled", label: "Cancelled" },
] as const;

export const DRIVE_LIMITS = [5, 10, 15, 20] as const;

type Item = { id: string; label: string };
export const ids = <T extends readonly Item[]>(list: T) =>
  list.map((i) => i.id) as unknown as [T[number]["id"], ...T[number]["id"][]];
export const labelOf = (list: readonly Item[], id: string) => list.find((i) => i.id === id)?.label ?? id;
