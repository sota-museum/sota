import { TIME_SLOTS, type TimeSlot } from "@/lib/api/types"
import { type MuseumVisit, getMuseumHours } from "@/lib/museum-visit"

export const VIETNAM_TIME_ZONE = "Asia/Ho_Chi_Minh"

const vietnamDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: VIETNAM_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

const vietnamClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: VIETNAM_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

export function getVietnamDate(now = new Date()) {
  return vietnamDate.format(now)
}

export function isVisitDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

/** Timed passes are released at most this many days ahead. */
export const BOOKING_WINDOW_DAYS = 90

export function getLatestVisitDate(today: string) {
  const latest = new Date(`${today}T00:00:00Z`)
  latest.setUTCDate(latest.getUTCDate() + BOOKING_WINDOW_DAYS)
  return latest.toISOString().slice(0, 10)
}

export type VisitDateIssue = "invalid" | "closed" | "too_far"

type VisitSchedule = {
  hours: ReturnType<typeof getMuseumHours>
  slots: TimeSlot[]
  issue: VisitDateIssue | null
}

export function getVisitSchedule(
  museum: MuseumVisit | undefined,
  date: string,
  now: Date
): VisitSchedule {
  const today = getVietnamDate(now)
  if (!isVisitDate(date) || date < today) return { hours: null, slots: [], issue: "invalid" }
  if (date > getLatestVisitDate(today)) return { hours: null, slots: [], issue: "too_far" }
  const hours = museum ? getMuseumHours(museum, date) : null
  if (museum && !hours) return { hours: null, slots: [], issue: "closed" }
  const cutoff = date === today ? vietnamClock.format(now) : ""
  const slots = TIME_SLOTS.filter((slot) => {
    const [start, end] = slot.split("-")
    return (!cutoff || start > cutoff) && (!hours || (start >= hours.opens && end <= hours.closes))
  })

  return { hours, slots, issue: null }
}
