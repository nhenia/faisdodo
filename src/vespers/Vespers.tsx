import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import data from "../deals.json"
import {
  DAY_NAMES,
  compassWord,
  dealFor,
  dowse,
  enrich,
  formatDays,
  formatHappyHour,
  formatOpen,
  formatRange,
  formatTime,
  formatWalk,
  freshen,
  money,
  nolaClock,
  rank,
  telLink,
  walkingDirections,
  windows,
  type Ranked,
  type Venue,
} from "./logic"
import { defaultOrigin, loadOrigin, locate, locateMessage, saveOrigin, searchPlaces, type LocateError, type Origin, type Place } from "./location"
import { Moon, Moss, Rod } from "./art"
import NightMap from "./NightMap"

type View = "rod" | "map" | "list"
const SEEN_KEY = "vespers-seen"
const REPORT_URL = "https://github.com/nhenia/faisdodo/issues/new?title=Wrong%20happy%20hour%3A%20"

const seenBefore = () => {
  try {
    return localStorage.getItem(SEEN_KEY) === "1"
  } catch {
    return false
  }
}
const markSeen = () => {
  try {
    localStorage.setItem(SEEN_KEY, "1")
  } catch {
    /* private mode */
  }
}

/** Re-render every 30 s so "lit" and "minutes left" stay true while the app sits open. */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  return now
}

/** The phone's compass heading (degrees from north), once the visitor turns it on. */
function useHeading() {
  const [heading, setHeading] = useState<number | null>(null)
  const [state, setState] = useState<"off" | "on" | "unavailable">("off")
  const start = useCallback(async () => {
    const DOE = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent
    try {
      if (DOE?.requestPermission && (await DOE.requestPermission()) !== "granted") return setState("unavailable")
    } catch {
      return setState("unavailable")
    }
    const onTurn = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => {
      const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null)
      if (h != null) setHeading(h)
    }
    const evt = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation"
    window.addEventListener(evt, onTurn as EventListener)
    setState("on")
    // No reading within 2 s: this device has no compass.
    setTimeout(() => setHeading((h) => (h == null ? (setState("unavailable"), null) : h)), 2000)
  }, [])
  return { heading, compass: state, startCompass: start }
}

export default function Vespers() {
  const now = useNow()
  const clock = nolaClock(now)
  const [welcome, setWelcome] = useState(() => !seenBefore())
  const [origin, setOrigin] = useState<Origin>(() => loadOrigin() ?? defaultOrigin())
  const [locError, setLocError] = useState<LocateError | null>(null)
  const [locating, setLocating] = useState(false)
  const [view, setView] = useState<View>("rod")
  const [openId, setOpenId] = useState<string | null>(null)
  const { heading, compass, startCompass } = useHeading()

  const venues = useMemo(() => (data.venues as Venue[]).map((v) => freshen(v, now)), [now])
  const ranked = useMemo(() => rank(enrich(venues, origin, clock)), [venues, origin, clock.day, clock.minutes])
  const target = dowse(ranked)
  const lit = ranked.filter((r) => r.hh.state === "now")

  const findMe = useCallback(async () => {
    setLocating(true)
    setLocError(null)
    try {
      const here = await locate()
      setOrigin(here)
      saveOrigin(here)
    } catch (e) {
      setLocError(e as LocateError)
    } finally {
      setLocating(false)
    }
  }, [])

  // Returning visitors who already allowed location: find them quietly.
  useEffect(() => {
    if (welcome || origin.source !== "default") return
    navigator.permissions
      ?.query({ name: "geolocation" as PermissionName })
      .then((p) => {
        if (p.state === "granted") findMe()
      })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [welcome])

  const enter = (withLocation: boolean) => {
    markSeen()
    setWelcome(false)
    if (withLocation) findMe()
  }

  const chooseAddress = (p: Place) => {
    setOrigin(p)
    saveOrigin(p)
    setLocError(null)
  }

  const open = ranked.find((r) => r.venue.id === openId) ?? null

  if (welcome) return <Welcome litCount={lit.length} onEnter={enter} />

  return (
    <div className="v-app">
      <Moss seed={11} density={34} />
      <header className="v-top">
        <h1 className="v-mark">Vespers</h1>
        <Moon lit={lit.length > 0} size={64} />
      </header>

      <nav className="v-views" aria-label="How to look">
        {(
          [
            ["rod", "Rod"],
            ["map", "Map"],
            ["list", "List"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>
            {label}
          </button>
        ))}
      </nav>

      <Whereabouts origin={origin} locating={locating} error={locError} onLocate={findMe} onAddress={chooseAddress} />

      {view === "rod" && (
        <RodView
          target={target}
          heading={heading}
          compass={compass}
          onCompass={startCompass}
          litCount={lit.length}
          day={clock.day}
          onOpen={setOpenId}
          others={lit.filter((r) => r !== target).slice(0, 3)}
          onShowAll={() => setView("list")}
        />
      )}
      {view === "map" && <NightMap items={ranked} origin={origin} selectedId={openId} onSelect={setOpenId} />}
      {(view === "list" || view === "map") && <List ranked={ranked} day={clock.day} onOpen={setOpenId} />}

      <footer className="v-foot">
        <p>
          A bar only glows here when it confirmed its happy hour itself, on its own website or to us by phone, in the last three weeks. Anything older or secondhand says <em>call first</em>.
        </p>
        <p>
          Bartenders and owners: <a href={REPORT_URL}>tell us your happy hour or fix a mistake</a>.
        </p>
        <p>New Orleans only. Times are New Orleans time.</p>
      </footer>

      <Sheet item={open} day={clock.day} onClose={() => setOpenId(null)} />
    </div>
  )
}

function Welcome({ litCount, onEnter }: { litCount: number; onEnter: (withLocation: boolean) => void }) {
  return (
    <div className="v-welcome">
      <Moss seed={3} density={40} />
      <div className="v-welcome-moon">
        <Moon lit size={180} />
      </div>
      <h1 className="v-mark v-mark-big">Vespers</h1>
      <p className="v-welcome-line">New Orleans happy hours. Only the ones the bar itself confirmed.</p>
      <p className="v-welcome-now">{litCount === 0 ? "Nothing is lit right now." : litCount === 1 ? "One is lit right now." : `${litCount} are lit right now.`}</p>
      <div className="v-welcome-actions">
        <button type="button" className="v-btn v-btn-moon" onClick={() => onEnter(true)}>
          Follow the rod
        </button>
        <button type="button" className="v-btn v-btn-ghost" onClick={() => onEnter(false)}>
          Start from Jackson Square
        </button>
      </div>
      <p className="v-welcome-small">Follow the rod asks for your location to point the way. It stays on your phone.</p>
    </div>
  )
}

function Whereabouts({
  origin,
  locating,
  error,
  onLocate,
  onAddress,
}: {
  origin: Origin
  locating: boolean
  error: LocateError | null
  onLocate: () => void
  onAddress: (p: Place) => void
}) {
  const [typing, setTyping] = useState(false)
  const showSearch = typing || !!error
  return (
    <section className="v-where" aria-label="Your starting point">
      <p>
        From <strong>{origin.source === "device" ? "where you are" : origin.label}</strong>
        {origin.source === "default" && " until we know where you are"}
      </p>
      <div className="v-where-actions">
        {origin.source !== "device" && (
          <button type="button" className="v-link" onClick={onLocate} disabled={locating}>
            {locating ? "Finding you…" : "Use my location"}
          </button>
        )}
        <button type="button" className="v-link" onClick={() => setTyping((t) => !t)} aria-expanded={showSearch}>
          Type an address
        </button>
      </div>
      {error && <p className="v-where-error" role="status">{locateMessage[error]}</p>}
      {showSearch && <AddressSearch onPick={(p) => (onAddress(p), setTyping(false))} />}
    </section>
  )
}

function AddressSearch({ onPick }: { onPick: (p: Place) => void }) {
  const [q, setQ] = useState("")
  const [hits, setHits] = useState<Place[]>([])
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const ctl = new AbortController()
    const t = setTimeout(() => {
      searchPlaces(q, ctl.signal)
        .then((h) => (setHits(h), setFailed(false)))
        .catch((e) => e.name !== "AbortError" && setFailed(true))
    }, 300)
    return () => (clearTimeout(t), ctl.abort())
  }, [q])
  return (
    <div className="v-search">
      <label htmlFor="v-addr">Address or landmark</label>
      <input id="v-addr" type="search" autoComplete="street-address" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Frenchmen St and Chartres" />
      {failed && <p className="v-where-error">Address search isn't answering. Try Use my location, or try again in a minute.</p>}
      {hits.length > 0 && (
        <ul>
          {hits.map((h, i) => (
            <li key={i}>
              <button type="button" onClick={() => onPick(h)}>
                <strong>{h.label}</strong> <span>{h.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function RodView({
  target,
  heading,
  compass,
  onCompass,
  litCount,
  day,
  onOpen,
  others,
  onShowAll,
}: {
  target: Ranked | null
  heading: number | null
  compass: "off" | "on" | "unavailable"
  onCompass: () => void
  litCount: number
  day: number
  onOpen: (id: string) => void
  others: Ranked[]
  onShowAll: () => void
}) {
  const angle = target?.bearing == null ? null : target.bearing - (heading ?? 0)
  const live = target?.hh.state === "now"
  const deal = target ? dealFor(target.venue, day) : ""

  return (
    <section className="v-rodview" aria-live="polite">
      <Rod key={target?.venue.id ?? "slack"} angle={angle} found={!!target} />
      {target ? (
        <div className="v-find">
          <p className="v-find-state">{live ? "Lit now" : "Nothing's lit near you yet. Next to light:"}</p>
          <h2 className="v-find-name">{target.venue.name}</h2>
          <p className="v-find-walk">
            <span className="v-num">{target.walk}</span> min walk {target.bearing != null && `to the ${compassWord(target.bearing)}`}
          </p>
          <p className="v-find-hh">{formatHappyHour(target.hh)}</p>
          {deal ? <p className="v-find-deal">{deal}</p> : <p className="v-find-deal is-quiet">Specials aren't posted. Ask at the bar.</p>}
          <div className="v-find-actions">
            <a className="v-btn v-btn-moon" href={walkingDirections(target.venue)} target="_blank" rel="noreferrer">
              Walk there
            </a>
            <button type="button" className="v-btn v-btn-ghost" onClick={() => onOpen(target.venue.id)}>
              Details
            </button>
          </div>
          {compass === "off" && (
            <button type="button" className="v-link v-compass" onClick={onCompass}>
              Turn the rod with my phone
            </button>
          )}
          {compass === "on" && heading == null && <p className="v-hint">Waiting for the compass…</p>}
          {compass === "unavailable" && <p className="v-hint">No compass on this device. North is up.</p>}
          {compass !== "on" && <p className="v-hint">North is at the top of the dial.</p>}
        </div>
      ) : (
        <div className="v-find">
          <p className="v-find-state">The rod hangs slack.</p>
          <h2 className="v-find-name is-dark">Nothing's lit tonight</h2>
          <p className="v-find-hh">No confirmed happy hour is on now or starting later today. The list shows when each one runs.</p>
        </div>
      )}
      {others.length > 0 && (
        <div className="v-also">
          <p>Also lit</p>
          <ul>
            {others.map((r) => (
              <li key={r.venue.id}>
                <button type="button" onClick={() => onOpen(r.venue.id)}>
                  <strong>{r.venue.name}</strong>
                  <span>
                    {formatWalk(r)}, until {r.hh.state === "now" && formatTime(r.hh.end)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {litCount > others.length + 1 && (
            <button type="button" className="v-link" onClick={onShowAll}>
              See all {litCount} lit bars
            </button>
          )}
        </div>
      )}
    </section>
  )
}

const GROUPS: { id: string; title: string; test: (r: Ranked) => boolean }[] = [
  { id: "lit", title: "Lit now", test: (r) => r.hh.state === "now" },
  { id: "later", title: "Lights later today", test: (r) => r.hh.state === "later" },
  { id: "dark", title: "Not tonight", test: (r) => (r.hh.state === "upcoming" || r.hh.state === "none") && !r.venue.hhUnposted },
  { id: "doubt", title: "Call first", test: (r) => r.hh.state === "none" && !!r.venue.hhUnposted },
]

function List({ ranked, day, onOpen }: { ranked: Ranked[]; day: number; onOpen: (id: string) => void }) {
  return (
    <section className="v-list" aria-label="Every happy hour">
      {GROUPS.map((g) => {
        const rows = ranked.filter(g.test)
        if (!rows.length) return null
        return (
          <div key={g.id} className={`v-group is-${g.id}`}>
            <h2>{g.title}</h2>
            <ul>
              {rows.map((r) => (
                <li key={r.venue.id}>
                  <button type="button" className="v-row" onClick={() => onOpen(r.venue.id)}>
                    <span className="v-row-name">{r.venue.name}</span>
                    <span className="v-row-walk">{formatWalk(r) ?? r.venue.area}</span>
                    <span className="v-row-hh">
                      {r.hh.state !== "none"
                        ? r.hh.state === "upcoming"
                          ? `${formatDays(r.venue.days)} ${formatRange(r.venue.start!, r.venue.end!)}`
                          : formatHappyHour(r.hh)
                        : r.venue.hhUnposted}
                    </span>
                    {r.hh.state !== "none" && dealFor(r.venue, day) && <span className="v-row-deal">{dealFor(r.venue, day)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </section>
  )
}

function Sheet({ item, day, onClose }: { item: Ranked | null; day: number; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (item && !d.open) d.showModal?.()
    if (!item && d.open) d.close()
  }, [item])
  const v = item?.venue
  return (
    <dialog ref={ref} className="v-sheet" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="v-sheet-name">
      {item && v && (
        <div className="v-sheet-body">
          <button type="button" className="v-close" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 5l14 14M19 5L5 19" />
            </svg>
          </button>
          <h2 id="v-sheet-name" className="v-sheet-name">
            {v.name}
          </h2>
          <p className="v-sheet-area">
            {v.area}
            {formatWalk(item) && `, ${formatWalk(item)}`}
          </p>

          {item.hh.state !== "none" ? (
            <div className={`v-sheet-hh${item.hh.state === "now" ? " is-lit" : ""}`}>
              <p className="v-sheet-when">{formatHappyHour(item.hh)}</p>
              <p>
                Happy hour {formatDays(v.days)}, {formatRange(v.start!, v.end!)}
              </p>
              {v.byDay ? (
                <ul className="v-byday">
                  {[1, 2, 3, 4, 5, 6, 0]
                    .filter((d) => v.byDay![String(d)])
                    .map((d) => (
                      <li key={d} aria-current={d === day ? "date" : undefined}>
                        <strong>{DAY_NAMES[d]}</strong> {v.byDay![String(d)]}
                      </li>
                    ))}
                </ul>
              ) : v.deal ? (
                <p className="v-sheet-deal">{v.deal}</p>
              ) : (
                <p className="v-sheet-deal is-quiet">Specials aren't posted. Ask at the bar.</p>
              )}
              {v.price != null && !v.byDay && <p className="v-sheet-from">From {money(v.price)}</p>}
            </div>
          ) : (
            <div className="v-sheet-hh is-doubt">
              <p className="v-sheet-when">Call first</p>
              <p>{v.hhUnposted}</p>
              {v.hhStale && <p className="v-quiet">Not confirmed by the bar{v.hhStale === "never confirmed by the bar" ? " yet" : ` since ${v.hhStale}`}.</p>}
            </div>
          )}

          {v.note && <p className="v-sheet-note">{v.note}</p>}

          <dl className="v-facts">
            <dt>Now</dt>
            <dd>{formatOpen(item.open)}</dd>
            {v.hours && (
              <>
                <dt>Hours</dt>
                <dd>
                  <HoursTable hours={v.hours} today={day} />
                </dd>
              </>
            )}
            <dt>Address</dt>
            <dd>{v.address.replace(/, New Orleans, LA.*$/, "")}</dd>
          </dl>

          <div className="v-sheet-actions">
            <a className="v-btn v-btn-moon" href={walkingDirections(v)} target="_blank" rel="noreferrer">
              Walk there
            </a>
            {v.phone && (
              <a className="v-btn v-btn-ghost" href={telLink(v.phone)}>
                Call {v.phone}
              </a>
            )}
            {v.website && (
              <a className="v-btn v-btn-ghost" href={v.website} target="_blank" rel="noreferrer">
                Website
              </a>
            )}
          </div>

          <p className="v-proof">
            {v.confidence === "confirmed" && v.verified ? (
              <>
                Confirmed on the bar's own {v.source.startsWith("phone") ? "phone line" : "website"} on {new Date(`${v.verified}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric" })}.{" "}
                {!v.source.startsWith("phone") && (
                  <a href={v.source} target="_blank" rel="noreferrer">
                    See the page
                  </a>
                )}
              </>
            ) : (
              <>
                Only <a href={v.source} target="_blank" rel="noreferrer">a third-party page</a> says this. The bar hasn't confirmed it.
              </>
            )}{" "}
            <a href={`${REPORT_URL}${encodeURIComponent(v.name)}`}>Report a mistake</a>
          </p>
        </div>
      )}
    </dialog>
  )
}

function HoursTable({ hours, today }: { hours: (string | null)[]; today: number }) {
  const show = (h: string | null) => (h == null ? "Not posted" : h === "closed" ? "Closed" : windows(h).map(([a, b]) => formatRange(a, b)).join(" and "))
  return (
    <table className="v-hours">
      <tbody>
        {[1, 2, 3, 4, 5, 6, 0].map((d) => (
          <tr key={d} aria-current={d === today ? "date" : undefined}>
            <th scope="row">{DAY_NAMES[d]}</th>
            <td>{show(hours[d])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
