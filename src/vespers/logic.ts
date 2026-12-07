// Vespers: pure, testable logic. No React, no browser APIs.
// Engine carried over from the Clutched/Moyster finder (New Orleans clock, happy-hour windows,
// opening hours, walking time, staleness), with the oyster price model taken out and the
// dowsing rod (bearing + compass words) added.

export type Kind = "cocktails" | "wine" | "beer" | "food"

export type Venue = {
  id: string
  name: string
  area: string
  address: string
  lat?: number | null
  lng?: number | null
  kind: string[]
  /** Cheapest posted happy-hour price in dollars ("from $5"). null when the bar doesn't post one. */
  price: number | null
  /** The specials, as the bar words them. Empty when the bar posts times but not specials. */
  deal: string
  /** 0 = Sunday … 6 = Saturday. */
  days: number[]
  start: string | null
  end: string | null
  /** A different special each day: { "1": "Half-price pitchers" }. */
  byDay?: Record<string, string>
  /**
   * Opening hours, Sunday first (index 0). "HH:MM-HH:MM", several joined by commas for split days,
   * "closed", or null when not published. Leave the whole field null if the hours aren't known.
   */
  hours?: (string | null)[] | null
  hoursSource?: string
  note: string
  phone?: string
  website?: string
  /** The page (or phone call) that proves the happy hour. */
  source: string
  /** Date a person last confirmed the happy hour against the bar's own words (YYYY-MM-DD). */
  verified?: string
  /** confirmed = the bar's own site or staff said it. lead = only press or a listing says it. */
  confidence: "confirmed" | "lead"
  /** A happy hour the bar has, but whose times aren't posted (or that has gone stale). */
  hhUnposted?: string
  /** Set by freshen(): the happy hour hasn't been re-confirmed since this date ("Nov 1"). Never in deals.json. */
  hhStale?: string
}

export type Coordinates = { lat: number; lng: number }
export type NolaClock = { day: number; minutes: number }

export type HappyHour =
  | { state: "now"; endsIn: number; start: string; end: string }
  | { state: "later"; startsIn: number; start: string; end: string }
  | { state: "upcoming"; dayOffset: number; day: number; start: string; end: string }
  | { state: "none" }

export type OpenStatus =
  | { state: "open"; until: string; closesIn: number; allDay?: boolean }
  | { state: "opens"; at: string; dayOffset: number; day: number }
  | { state: "unknown" }

export type Ranked = {
  venue: Venue
  miles: number | null
  walk: number | null
  /** Compass bearing from you to the bar, 0 = north, clockwise. */
  bearing: number | null
  hh: HappyHour
  open: OpenStatus
}

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

/** Jackson Square. Used, and labelled as such, until we know where you are. */
export const DEFAULT_ORIGIN: Coordinates & { label: string } = { lat: 29.95746, lng: -90.06301, label: "Jackson Square" }

export function nolaClock(date: Date = new Date()): NolaClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ""
  return { day: DAY_NAMES.indexOf(get("weekday")), minutes: (Number(get("hour")) % 24) * 60 + Number(get("minute")) }
}

export const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number)
  return h * 60 + (m || 0)
}

/** A window in minutes after midnight. A window that ends at or before its start runs past midnight. */
export function span(start: string, end: string): [number, number] {
  const s = toMinutes(start)
  let e = toMinutes(end)
  if (e <= s) e += 1440
  return [s, e]
}

const yesterday = (day: number) => (day + 6) % 7

export function happyHour(venue: Venue, clock: NolaClock): HappyHour {
  if (!venue.start || !venue.end || venue.days.length === 0) return { state: "none" }
  const [start, end] = span(venue.start, venue.end)
  const window = { start: venue.start, end: venue.end }
  if (venue.days.includes(clock.day) && clock.minutes >= start && clock.minutes < end)
    return { state: "now", endsIn: end - clock.minutes, ...window }
  if (end > 1440 && venue.days.includes(yesterday(clock.day)) && clock.minutes < end - 1440)
    return { state: "now", endsIn: end - 1440 - clock.minutes, ...window }
  if (venue.days.includes(clock.day) && clock.minutes < start) return { state: "later", startsIn: start - clock.minutes, ...window }
  for (let offset = 1; offset <= 7; offset++) {
    const day = (clock.day + offset) % 7
    if (venue.days.includes(day)) return { state: "upcoming", dayOffset: offset, day, ...window }
  }
  return { state: "none" }
}

export const windows = (entry: string): [string, string][] => entry.split(",").map((w) => w.trim().split("-") as [string, string])

/** Is the bar open right now, and if not, when next? Unknown hours stay unknown. */
export function openStatus(venue: Venue, clock: NolaClock): OpenStatus {
  const hours = venue.hours
  if (!hours || hours.length !== 7) return { state: "unknown" }
  const today = hours[clock.day]
  if (today && today !== "closed") {
    if (today === "00:00-24:00") return { state: "open", until: "24:00", closesIn: 1440 - clock.minutes, allDay: true }
    for (const [a, b] of windows(today)) {
      const [s, e] = span(a, b)
      if (clock.minutes >= s && clock.minutes < e) return { state: "open", until: b, closesIn: e - clock.minutes }
    }
  }
  const prev = hours[yesterday(clock.day)]
  if (prev && prev !== "closed") {
    for (const [a, b] of windows(prev)) {
      const [, e] = span(a, b)
      if (e > 1440 && clock.minutes < e - 1440) return { state: "open", until: b, closesIn: e - 1440 - clock.minutes }
    }
  }
  for (let offset = 0; offset <= 7; offset++) {
    const day = (clock.day + offset) % 7
    const entry = hours[day]
    if (entry == null) return { state: "unknown" }
    if (entry === "closed") continue
    for (const [a, b] of windows(entry)) {
      const [s] = span(a, b)
      if (offset === 0 && s <= clock.minutes) continue
      return { state: "opens", at: a, dayOffset: offset, day }
    }
  }
  return { state: "unknown" }
}

// ---------- Distance and direction ----------

const rad = (v: number) => (v * Math.PI) / 180

export function milesBetween(a: Coordinates, b: Coordinates) {
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 3958.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

/** Initial compass bearing from a to b in degrees (0 = north, 90 = east). */
export function bearingBetween(a: Coordinates, b: Coordinates) {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat))
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng))
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

const POINTS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"]
/** 47 → "northeast". */
export const compassWord = (deg: number) => POINTS[Math.round((((deg % 360) + 360) % 360) / 45) % 8]

/** Walking minutes from straight-line miles: +25% for the street grid, 3 mph. Minimum 1. */
export const walkMinutes = (miles: number) => Math.max(1, Math.ceil(miles * 1.25 * 20))

export const hasCoords = (v: Venue): v is Venue & { lat: number; lng: number } =>
  typeof v.lat === "number" && typeof v.lng === "number" && Number.isFinite(v.lat) && Number.isFinite(v.lng)

export function enrich(venues: Venue[], origin: Coordinates, clock: NolaClock): Ranked[] {
  return venues.map((venue) => {
    const miles = hasCoords(venue) ? milesBetween(origin, venue) : null
    return {
      venue,
      miles,
      walk: miles == null ? null : walkMinutes(miles),
      bearing: hasCoords(venue) ? bearingBetween(origin, venue) : null,
      hh: happyHour(venue, clock),
      open: openStatus(venue, clock),
    }
  })
}

// ---------- What's lit ----------

/** Lit = a happy hour confirmed by the bar and running right now. The only thing the rod points at. */
export const isLit = (r: Ranked) => r.hh.state === "now"
/** Kindling = confirmed and starting later today. */
export const isKindling = (r: Ranked) => r.hh.state === "later"

const byMiles = (a: Ranked, b: Ranked) => (a.miles ?? Infinity) - (b.miles ?? Infinity) || a.venue.name.localeCompare(b.venue.name)

const litRank = (r: Ranked) => (r.hh.state === "now" ? 0 : r.hh.state === "later" ? 1 : r.hh.state === "upcoming" ? 2 : 3)

/** Live happy hours first (nearest first), then later today (soonest first), then the rest by distance. */
export function rank(list: Ranked[]): Ranked[] {
  return [...list].sort(
    (a, b) =>
      litRank(a) - litRank(b) ||
      (a.hh.state === "later" && b.hh.state === "later" ? a.hh.startsIn - b.hh.startsIn : 0) ||
      byMiles(a, b),
  )
}

/** Where the rod points: the nearest lit bar; failing that the soonest one starting today; else null. */
export function dowse(list: Ranked[]): Ranked | null {
  const mapped = list.filter((r) => r.bearing != null)
  const lit = mapped.filter(isLit).sort(byMiles)
  if (lit.length) return lit[0]
  const later = mapped.filter(isKindling).sort((a, b) => (a.hh as { startsIn: number }).startsIn - (b.hh as { startsIn: number }).startsIn || byMiles(a, b))
  return later[0] ?? null
}

/** Today's special for bars that change it daily, else the standing deal. */
export function dealFor(venue: Venue, day: number) {
  return venue.byDay?.[String(day)] ?? venue.deal
}

// ---------- Staleness ----------

export function daysSince(isoDate: string, now: Date = new Date()) {
  const then = new Date(`${isoDate}T12:00:00-06:00`).getTime()
  if (!Number.isFinite(then)) return Infinity
  return Math.floor((now.getTime() - then) / 86_400_000)
}

/** A happy hour not re-confirmed within this many days fades out of the live list. */
export const DEAL_STALE_AFTER_DAYS = 21
/** After this many days without any check, the whole app warns visitors. */
export const STALE_AFTER_DAYS = 45

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/**
 * Vespers only lights what a bar has confirmed recently. A lead (press only) or a happy hour
 * nobody has re-confirmed in DEAL_STALE_AFTER_DAYS is shown as "call to confirm" instead of live.
 */
export function freshen(venue: Venue, now: Date = new Date()): Venue {
  if (!venue.start || !venue.end || venue.days.length === 0) return venue
  const age = venue.confidence === "confirmed" && venue.verified ? daysSince(venue.verified, now) : Infinity
  if (age <= DEAL_STALE_AFTER_DAYS) return venue
  const [, m, d] = (venue.verified ?? "").split("-").map(Number)
  const when = venue.confidence === "lead" ? "never confirmed by the bar" : venue.verified && m ? `${MONTHS[m - 1]} ${d}` : "a while"
  const summary = [venue.deal, `${formatDays(venue.days)} ${formatRange(venue.start, venue.end)}`].filter(Boolean).join(", ")
  return { ...venue, price: null, deal: "", days: [], start: null, end: null, byDay: undefined, hhUnposted: summary, hhStale: when }
}

// ---------- Formatting ----------

/** "10 pm", "11:30 am", "12 am". */
export function formatTime(time: string) {
  const [raw, m] = time.split(":").map(Number)
  const h = raw % 24
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h >= 12 ? "pm" : "am"}`
}

/** "3–6 pm", "11:30 am–9 pm", "3 pm–12 am". */
export function formatRange(start: string, end: string) {
  const a = formatTime(start)
  const b = formatTime(end)
  const overnight = toMinutes(end) <= toMinutes(start)
  return !overnight && a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)}–${b}` : `${a}–${b}`
}

export function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} hr ${m} min` : `${h} hr`
}

export function formatHappyHour(hh: HappyHour): string {
  switch (hh.state) {
    case "now":
      return `Lit until ${formatTime(hh.end)}, ${formatDuration(hh.endsIn)} left`
    case "later":
      return `Lights at ${formatTime(hh.start)}, in ${formatDuration(hh.startsIn)}`
    case "upcoming":
      return `Next: ${hh.dayOffset === 1 ? "tomorrow" : DAY_NAMES[hh.day]} ${formatRange(hh.start, hh.end)}`
    default:
      return ""
  }
}

export function formatOpen(open: OpenStatus): string {
  switch (open.state) {
    case "open":
      if (open.allDay) return "Open 24 hours"
      return open.closesIn <= 45 ? `Open, closes ${formatTime(open.until)} (${open.closesIn} min)` : `Open until ${formatTime(open.until)}`
    case "opens":
      return `Closed, opens ${open.dayOffset === 0 ? "" : open.dayOffset === 1 ? "tomorrow " : `${DAY_NAMES[open.day]} `}${formatTime(open.at)}`
    default:
      return "Hours not posted"
  }
}

export function formatWalk(r: Pick<Ranked, "walk" | "miles">): string | null {
  if (r.walk == null || r.miles == null) return null
  if (r.walk <= 45) return `${r.walk} min walk`
  return `${r.miles.toFixed(1)} mi, ride`
}

/** "Daily", "Mon–Fri", "Tue", "Sun, Mon, Thu–Sat". */
export function formatDays(days: number[]) {
  const set = [...new Set(days)].sort((a, b) => a - b)
  if (set.length === 7) return "Daily"
  if (set.length === 0) return ""
  for (let start = 0; start < 7; start++) {
    const run = Array.from({ length: set.length }, (_, i) => (start + i) % 7)
    if (run.every((d) => set.includes(d)) && !set.includes((start + 6) % 7))
      return run.length === 1 ? DAY_NAMES[start] : `${DAY_NAMES[start]}–${DAY_NAMES[run[run.length - 1]]}`
  }
  return set.map((d) => DAY_NAMES[d]).join(", ")
}

export const money = (n: number) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`)

export const telLink = (phone: string) => `tel:+1${phone.replace(/\D/g, "")}`

export function walkingDirections(venue: Venue) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${venue.name}, ${venue.address}`)}&travelmode=walking`
}
