import { getMuseumHours, museumVisits } from "@/lib/museum-visit"
import {
  BOOKING_WINDOW_DAYS,
  getLatestVisitDate,
  getVietnamDate,
  getVisitSchedule,
  isVisitDate,
} from "@/lib/visit-schedule"
import { describe, expect, it } from "vitest"

const naturalHistory = museumVisits[0]
const hirshhorn = museumVisits[4]
const vnMorning = new Date("2026-12-21T03:05:00Z")

describe("Vietnam museum booking schedules", () => {
  it("stops releasing passes beyond the booking window", () => {
    expect(BOOKING_WINDOW_DAYS).toBe(90)
    expect(getLatestVisitDate("2026-12-21")).toBe("2027-03-21")
    expect(getVisitSchedule(naturalHistory, "2027-03-22", vnMorning).issue).toBe("too_far")
    expect(getVisitSchedule(naturalHistory, "2027-03-21", vnMorning).issue).not.toBe("too_far")
  })

  it("uses the Asia/Ho_Chi_Minh date across UTC midnight boundaries", () => {
    expect(getVietnamDate(new Date("2026-12-10T16:59:00Z"))).toBe("2026-12-10")
    expect(getVietnamDate(new Date("2026-12-10T17:00:00Z"))).toBe("2026-12-11")
  })

  it("handles the Christmas closing day and Hirshhorn's Monday opening", () => {
    expect(getMuseumHours(hirshhorn, "2026-12-21")).toEqual({ opens: "12:00", closes: "17:30" })
    expect(getMuseumHours(hirshhorn, "2026-12-22")?.opens).toBe("10:00")
    expect(getMuseumHours(naturalHistory, "2026-12-25")).toBeNull()
    expect(getVisitSchedule(naturalHistory, "2026-12-25", vnMorning)).toMatchObject({
      issue: "closed",
      slots: [],
    })
    expect(getVisitSchedule(hirshhorn, "2026-12-21", vnMorning).slots).toEqual(["14:00-16:00"])
  })

  it("offers only upcoming slots contained in opening hours", () => {
    expect(getVisitSchedule(naturalHistory, "2026-12-22", vnMorning).slots).toEqual([
      "11:00-13:00",
      "14:00-16:00",
    ])
    expect(
      getVisitSchedule(naturalHistory, "2026-12-21", new Date("2026-12-21T04:01:00Z")).slots
    ).toEqual(["14:00-16:00"])
    expect(
      getVisitSchedule(naturalHistory, "2026-07-10", new Date("2026-07-10T04:01:00Z")).slots
    ).toEqual(["14:00-16:00"])
    expect(getVisitSchedule(undefined, "2026-12-22", vnMorning).slots).toHaveLength(4)
  })

  it("rejects missing, impossible and past dates", () => {
    expect(isVisitDate("")).toBe(false)
    expect(isVisitDate("2026-13-01")).toBe(false)
    expect(isVisitDate("2026-02-29")).toBe(false)
    expect(isVisitDate("2028-02-29")).toBe(true)
    expect(getVisitSchedule(naturalHistory, "2026-12-20", vnMorning).issue).toBe("invalid")
  })
})
