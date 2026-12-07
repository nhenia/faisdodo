import { test } from "node:test"
import assert from "node:assert/strict"
import data from "../deals.json" with { type: "json" }
import {
  bearingBetween,
  compassWord,
  dealFor,
  dowse,
  enrich,
  formatDays,
  formatRange,
  freshen,
  happyHour,
  nolaClock,
  openStatus,
  rank,
  DEAL_STALE_AFTER_DAYS,
  type Venue,
} from "./logic.ts"

const venues = data.venues as Venue[]

const base: Venue = {
  id: "t",
  name: "Test Bar",
  area: "Marigny",
  address: "1 Frenchmen St, New Orleans, LA",
  lat: 29.9645,
  lng: -90.0578,
  kind: ["cocktails"],
  price: 5,
  deal: "$5 wells",
  days: [1, 2, 3, 4, 5],
  start: "16:00",
  end: "19:00",
  note: "",
  source: "https://example.com",
  verified: "2026-12-01",
  confidence: "confirmed",
}

test("New Orleans clock, whatever the phone's time zone", () => {
  // 2026-12-07 22:30 UTC = Monday 4:30 pm in New Orleans (CST, UTC-6)
  assert.deepEqual(nolaClock(new Date("2026-12-07T22:30:00Z")), { day: 1, minutes: 16 * 60 + 30 })
  // midnight is 0, not 24
  assert.equal(nolaClock(new Date("2026-12-08T06:00:00Z")).minutes, 0)
})

test("happy hour now, later, upcoming, past midnight", () => {
  assert.equal(happyHour(base, { day: 1, minutes: 17 * 60 }).state, "now")
  const later = happyHour(base, { day: 1, minutes: 15 * 60 })
  assert.equal(later.state, "later")
  assert.equal(later.state === "later" && later.startsIn, 60)
  const sat = happyHour(base, { day: 6, minutes: 17 * 60 })
  assert.equal(sat.state === "upcoming" && sat.day, 1)
  const late = { ...base, days: [2], start: "15:00", end: "00:00" }
  assert.equal(happyHour(late, { day: 2, minutes: 23 * 60 + 30 }).state, "now")
  assert.equal(happyHour(late, { day: 3, minutes: 5 }).state, "upcoming")
  assert.equal(happyHour({ ...base, days: [] }, { day: 1, minutes: 0 }).state, "none")
})

test("opening hours, split days and unknowns", () => {
  const v = { ...base, hours: ["closed", "07:00-14:00,17:00-22:00", null, null, null, null, null] }
  assert.equal(openStatus(v, { day: 1, minutes: 15 * 60 }).state, "opens")
  assert.equal(openStatus(v, { day: 1, minutes: 18 * 60 }).state, "open")
  assert.equal(openStatus({ ...base, hours: null }, { day: 1, minutes: 0 }).state, "unknown")
})

test("leads and stale happy hours fade to call-to-confirm", () => {
  const now = new Date("2026-12-07T18:00:00Z")
  assert.equal(freshen(base, now), base)
  const lead = freshen({ ...base, confidence: "lead", verified: undefined }, now)
  assert.equal(lead.start, null)
  assert.equal(lead.hhStale, "never confirmed by the bar")
  assert.match(lead.hhUnposted ?? "", /Mon–Fri 4–7/)
  const old = freshen({ ...base, verified: "2026-10-01" }, now)
  assert.equal(old.days.length, 0)
  assert.equal(old.hhStale, "Oct 1")
  assert.ok(DEAL_STALE_AFTER_DAYS >= 14 && DEAL_STALE_AFTER_DAYS <= 30)
})

test("the rod points at the nearest lit bar, else the next to light", () => {
  const origin = { lat: 29.9575, lng: -90.063 }
  const far = { ...base, id: "far", lat: 29.92, lng: -90.11 }
  const near = { ...base, id: "near", lat: 29.959, lng: -90.062 }
  const dark = { ...base, id: "dark", lat: 29.9576, lng: -90.0631, days: [0] }
  const mon5 = { day: 1, minutes: 17 * 60 }
  assert.equal(dowse(enrich([far, near, dark], origin, mon5))?.venue.id, "near")
  const mon3 = { day: 1, minutes: 15 * 60 }
  assert.equal(dowse(enrich([far, near], origin, mon3))?.hh.state, "later")
  assert.equal(dowse(enrich([dark], origin, mon5)), null)
  assert.equal(rank(enrich([dark, far, near], origin, mon5))[0].venue.id, "near")
})

test("bearings and compass words", () => {
  const a = { lat: 29.95, lng: -90.07 }
  assert.ok(Math.abs(bearingBetween(a, { lat: 29.96, lng: -90.07 }) - 0) < 0.5)
  assert.ok(Math.abs(bearingBetween(a, { lat: 29.95, lng: -90.06 }) - 90) < 0.5)
  assert.equal(compassWord(47), "northeast")
  assert.equal(compassWord(359), "north")
  assert.equal(compassWord(-90), "west")
})

test("formatting", () => {
  assert.equal(formatDays([1, 2, 3, 4, 5]), "Mon–Fri")
  assert.equal(formatDays([0, 1, 4, 5, 6]), "Thu–Mon")
  assert.equal(formatDays([0, 1, 2, 3, 4, 5, 6]), "Daily")
  assert.equal(formatRange("15:00", "18:00"), "3–6 pm")
  assert.equal(formatRange("15:00", "00:00"), "3 pm–12 am")
  assert.equal(dealFor({ ...base, byDay: { "2": "Pitchers" } }, 2), "Pitchers")
  assert.equal(dealFor(base, 2), "$5 wells")
})

// ---------- The data itself ----------

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const HOURS = /^(closed|([01]\d|2[0-4]):[0-5]\d-([01]\d|2[0-4]):[0-5]\d(,([01]\d|2[0-4]):[0-5]\d-([01]\d|2[0-4]):[0-5]\d)*)$/

test("every venue is well-formed", () => {
  const ids = new Set<string>()
  for (const v of venues) {
    assert.ok(!ids.has(v.id), `duplicate id ${v.id}`)
    ids.add(v.id)
    assert.ok(v.name && v.address && v.area, v.id)
    assert.match(v.source, /^https:\/\/|^phone: /, `${v.id} needs a source`)
    assert.ok(v.confidence === "confirmed" || v.confidence === "lead", v.id)
    if (v.confidence === "confirmed") assert.match(v.verified ?? "", /^\d{4}-\d{2}-\d{2}$/, `${v.id} confirmed without a date`)
    if (v.confidence === "lead") assert.equal(v.verified, undefined, `${v.id}: a lead can't carry a verified date`)
    for (const d of v.days) assert.ok(Number.isInteger(d) && d >= 0 && d <= 6, v.id)
    if (v.days.length) assert.ok(TIME.test(v.start ?? "") && TIME.test(v.end ?? ""), `${v.id} times`)
    if (v.hours) {
      assert.equal(v.hours.length, 7, v.id)
      for (const h of v.hours) if (h != null) assert.match(h, HOURS, `${v.id} hours "${h}"`)
    }
    if (v.price != null) assert.ok(v.price > 0 && v.price < 100, v.id)
  }
})

test("every venue is inside New Orleans (rough Orleans Parish box; the robot does the exact parish check)", () => {
  for (const v of venues) {
    assert.ok(typeof v.lat === "number" && typeof v.lng === "number", `${v.id} has no map point`)
    assert.ok(v.lat! > 29.86 && v.lat! < 30.2 && v.lng! > -90.14 && v.lng! < -89.62, `${v.id} is outside New Orleans`)
    assert.doesNotMatch(v.address.toLowerCase(), /kenner|metairie|chalmette|harahan|gretna|arabi/, v.id)
  }
})
