import { useEffect, useRef, useState } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import { hasCoords, type Ranked } from "./logic"
import type { Origin } from "./location"

const OSM_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
const OSM_FALLBACK = "https://a.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png"

type Props = { items: Ranked[]; origin: Origin; selectedId: string | null; onSelect: (id: string) => void }

/** The street map after dark: OpenStreetMap tiles inverted to ink, bars as moons. */
export default function NightMap({ items, origin, selectedId, onSelect }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const you = useRef<L.Marker | null>(null)
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const [tilesFailed, setTilesFailed] = useState(false)
  const mapped = items.filter((r) => hasCoords(r.venue))

  useEffect(() => {
    if (!el.current || map.current) return
    const m = L.map(el.current, { zoomControl: false, scrollWheelZoom: false } as L.MapOptions)
    m.setView([origin.lat, origin.lng], 14)
    L.control.zoom({ position: "bottomright" }).addTo(m)
    let errors = 0
    let loads = 0
    let fellBack = false
    const tiles = L.tileLayer(OSM_TILES, {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    })
      .on("tileerror", () => {
        if (++errors < 3 || loads > 0) return
        if (!fellBack) {
          fellBack = true
          errors = 0
          tiles.setUrl(OSM_FALLBACK)
        } else setTilesFailed(true)
      })
      .on("tileload", () => {
        loads++
        setTilesFailed(false)
      })
      .addTo(m)
    layer.current = L.layerGroup().addTo(m)
    map.current = m
    const ro = new ResizeObserver(() => m.invalidateSize({ pan: false }))
    ro.observe(el.current)
    return () => {
      ro.disconnect()
      m.remove()
      map.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Frame you plus the nearest lit (or nearest) bars.
  const key = `${origin.lat},${origin.lng}`
  useEffect(() => {
    const m = map.current
    if (!m) return
    const pts: L.LatLngExpression[] = [[origin.lat, origin.lng], ...mapped.slice(0, 4).map((r) => [r.venue.lat!, r.venue.lng!] as L.LatLngExpression)]
    m.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 16 })
    you.current?.remove()
    you.current = L.marker([origin.lat, origin.lng], {
      icon: L.divIcon({ className: "v-you", html: "<i></i>", iconSize: [20, 20] }),
      keyboard: false,
      interactive: false,
      zIndexOffset: -100,
    }).addTo(m)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    const g = layer.current
    if (!g) return
    g.clearLayers()
    for (const r of mapped) {
      const v = r.venue
      const state = r.hh.state === "now" ? "lit" : r.hh.state === "later" ? "kindling" : v.hhStale ? "doubt" : "dark"
      const selected = v.id === selectedId
      const size = state === "lit" ? 30 : 22
      const marker = L.marker([v.lat!, v.lng!], {
        icon: L.divIcon({
          className: `v-pin is-${state}${selected ? " is-selected" : ""}`,
          html: "<i></i>",
          iconSize: [size, size],
        }),
        title: v.name,
        alt: `${v.name}${state === "lit" ? ", happy hour on now" : state === "kindling" ? ", happy hour later today" : ""}`,
        riseOnHover: true,
        zIndexOffset: selected ? 1000 : state === "lit" ? 500 : state === "kindling" ? 200 : 0,
      })
      marker.on("click", () => onSelectRef.current(v.id))
      marker.addTo(g)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, selectedId])

  return (
    <div className="v-map">
      <div ref={el} className="v-map-canvas" role="region" aria-label="Map of happy hours" />
      <p className="v-legend" aria-hidden="true">
        <span><i className="v-pin is-lit" /> Lit now</span>
        <span><i className="v-pin is-kindling" /> Later today</span>
        <span><i className="v-pin is-dark" /> Not tonight</span>
        <span><i className="v-pin is-doubt" /> Call first</span>
      </p>
      {tilesFailed && <p className="v-map-note">The street map didn't load. The bars are still listed below.</p>}
    </div>
  )
}
