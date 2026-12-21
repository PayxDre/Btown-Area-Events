export interface EventView {
  id: string; slug: string; title: string; town: string;
  startTime: string | null; endTime: string | null; allDay: boolean;
  venueName: string; address: string; lat: number | null; lng: number | null;
  setting: string; costLabel: string; isFree: boolean; priceMin: number | null;
  ageGroups: string[]; categories: string[]; timeWindows: string[];
  description: string; sourceUrl: string | null; imageUrl: string | null; imageCredit: string | null;
  ticketStatus: string; status: string; sellOutRisk: boolean; registrationDeadline: string | null;
  isStanding: boolean; openDays: number[]; closedDates: string[]; hoursNote: string | null;
  editorsPick: boolean; verifiedAt: string | null;
}
export interface Drive { miles: number; minutes: number }
export type DriveMap = Record<string, Drive>;
export const coordKey = (lat: number, lng: number) => `${lat.toFixed(4)},${lng.toFixed(4)}`;
export const driveFor = (e: { lat: number | null; lng: number | null }, m: DriveMap): Drive | undefined =>
  e.lat == null || e.lng == null ? undefined : m[coordKey(e.lat, e.lng)];
