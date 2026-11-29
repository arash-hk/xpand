// Pure occupancy rules — no database access.
import type { SpaceType } from "@prisma/client";

export type Period = { start: Date; end: Date | null }; // end null = open-ended

export const overlaps = (a: Period, b: Period) =>
  (a.end == null || a.end >= b.start) && (b.end == null || b.end >= a.start);

/** Seat limit for a space type; null = no limit (virtual offices). */
export const seatLimit = (type: SpaceType, capacity: number): number | null => (type === "VIRTUAL_OFFICE" ? null : capacity);

/**
 * Highest number of seats taken at any moment of `period` by the given contracts.
 * Peak load can only change at a contract start, so checking those points is enough.
 */
export function peakSeats(contracts: (Period & { seats: number })[], period: Period): number {
  const inRange = contracts.filter((c) => overlaps(c, period));
  const points = [period.start, ...inRange.map((c) => c.start).filter((d) => d > period.start && (period.end == null || d <= period.end))];
  let peak = 0;
  for (const p of points) {
    const at = inRange.filter((c) => c.start <= p && (c.end == null || c.end >= p)).reduce((s, c) => s + c.seats, 0);
    peak = Math.max(peak, at);
  }
  return peak;
}

export type SpaceState = "free" | "partial" | "full";
export function spaceState(used: number, capacity: number): SpaceState {
  if (used <= 0) return "free";
  return used >= capacity ? "full" : "partial";
}
