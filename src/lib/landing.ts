import type { Filters } from "./filters";

export const LANDING: Record<string, { title: string; heading: string; intro: string; preset: Partial<Filters> }> = {
  "this-weekend": { title: "This weekend in Boyertown, Gilbertsville & Pottstown", heading: "This weekend in the three towns", intro: "Friday to Sunday in Boyertown, Gilbertsville and Pottstown, with real drive times.", preset: { date: "weekend" } },
  today: { title: "Things to do today near Boyertown & Pottstown", heading: "On today", intro: "Still happening today in Boyertown, Gilbertsville and Pottstown.", preset: { date: "today", standing: "on" } },
  boyertown: { title: "Boyertown, PA events this weekend", heading: "What's on in Boyertown", intro: "Events and open spots in Boyertown, 19512.", preset: { towns: ["boyertown"] } },
  gilbertsville: { title: "Gilbertsville, PA events this weekend", heading: "What's on in Gilbertsville", intro: "Events and open spots in Gilbertsville, 19525.", preset: { towns: ["gilbertsville"] } },
  pottstown: { title: "Pottstown, PA events this weekend", heading: "What's on in Pottstown", intro: "Events and open spots in Pottstown, 19464.", preset: { towns: ["pottstown"] } },
  "indoor-rainy-day": { title: "Indoor & rainy-day things to do near Pottstown & Boyertown", heading: "Rainy or cold? Go inside", intro: "Indoor places where you can walk in or still get tickets.", preset: { rainy: true, standing: "on" } },
  free: { title: "Free things to do in Boyertown, Gilbertsville & Pottstown", heading: "Free this weekend", intro: "No ticket, no cover.", preset: { costs: ["free"], standing: "on" } },
  toddlers: { title: "Toddler activities in Boyertown, Gilbertsville & Pottstown", heading: "Good for toddlers", intro: "Picks that suit ages 0 to 3. Use the time filter to plan around naps.", preset: { ages: ["toddlers"], standing: "on" } },
};
