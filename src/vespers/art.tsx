// Drawn by code: Spanish moss, the moon, the willow dowsing rod. No image files, works offline.
import { useMemo } from "react"

/** Deterministic pseudo-random numbers, so the moss hangs the same way on every load. */
function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

/** A fringe of Spanish moss hanging from the top edge. Purely decorative. */
export function Moss({ seed = 7, density = 26 }: { seed?: number; density?: number }) {
  const paths = useMemo(() => {
    const rnd = seeded(seed)
    const out: { d: string; w: number; o: number }[] = []
    for (let i = 0; i < density; i++) {
      const x0 = (i / density) * 1000 + rnd() * 30
      const len = 30 + rnd() ** 2 * 170
      let x = x0
      let y = 0
      let d = `M${x.toFixed(1)} ${y}`
      const steps = 5 + Math.floor(rnd() * 5)
      for (let k = 0; k < steps; k++) {
        const nx = x + (rnd() - 0.5) * 14
        const ny = y + len / steps
        d += ` Q${(x + (rnd() - 0.5) * 18).toFixed(1)} ${(y + len / steps / 2).toFixed(1)} ${nx.toFixed(1)} ${ny.toFixed(1)}`
        // soft side wisps that curl back down
        if (rnd() > 0.5) {
          const dir = rnd() > 0.5 ? 1 : -1
          d += ` M${nx.toFixed(1)} ${ny.toFixed(1)} q${(dir * 8).toFixed(1)} 4 ${(dir * (6 + rnd() * 8)).toFixed(1)} ${(10 + rnd() * 14).toFixed(1)} M${nx.toFixed(1)} ${ny.toFixed(1)}`
        }
        x = nx
        y = ny
      }
      out.push({ d, w: 0.8 + rnd() * 1.6, o: 0.35 + rnd() * 0.55 })
    }
    return out
  }, [seed, density])
  return (
    <svg className="v-moss" viewBox="0 0 1000 200" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
      <path d="M-10 2 Q250 14 500 4 T1010 6" className="v-moss-limb" />
      {paths.map((p, i) => (
        <path key={i} d={p.d} strokeWidth={p.w} opacity={p.o} />
      ))}
    </svg>
  )
}

/**
 * The moon is the app's state light: full and glowing when a confirmed happy hour is running
 * near you, a thin crescent when nothing is lit.
 */
export function Moon({ lit, size = 96 }: { lit: boolean; size?: number }) {
  return (
    <svg className={`v-moon${lit ? " is-lit" : ""}`} width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="v-moon-face" cx="-0.15" cy="-0.2" r="0.9">
          <stop offset="0" stopColor="#fff6d6" />
          <stop offset="0.6" stopColor="#f5c542" />
          <stop offset="1" stopColor="#c99a1c" />
        </radialGradient>
        <mask id="v-moon-crescent">
          <rect x="-50" y="-50" width="100" height="100" fill="white" />
          <circle cx={lit ? 200 : 15} cy={lit ? 0 : -8} r="30" fill="black" />
        </mask>
      </defs>
      <circle r="34" className="v-moon-halo" />
      <g mask="url(#v-moon-crescent)">
        <circle r="30" fill="url(#v-moon-face)" />
        <circle cx="-9" cy="-6" r="5" className="v-moon-crater" />
        <circle cx="8" cy="10" r="3.5" className="v-moon-crater" />
        <circle cx="-4" cy="14" r="2.5" className="v-moon-crater" />
      </g>
    </svg>
  )
}

/**
 * A forked willow dowsing rod seen from above: you hold the two handles at the bottom, the tip
 * points the way. `angle` is degrees clockwise from straight up. When there's nothing to find
 * (`angle` null) the rod hangs slack and wanders.
 */
export function Rod({ angle, found }: { angle: number | null; found: boolean }) {
  return (
    <div className={`v-rod${angle == null ? " is-slack" : ""}${found ? " is-found" : ""}`} aria-hidden="true">
      <svg viewBox="-160 -160 320 320" focusable="false">
        <circle r="150" className="v-dial" />
        {Array.from({ length: 72 }, (_, i) => (
          <line key={i} y1={-150} y2={i % 18 === 0 ? -134 : i % 2 === 0 ? -142 : -146} transform={`rotate(${i * 5})`} className="v-tick" />
        ))}
        <text y="-108" className="v-north">N</text>
        <g className="v-rod-turn" style={{ transform: `rotate(${angle ?? 0}deg)` }}>
          <g className="v-rod-sway">
            {/* the fork: two arms from your hands meet at the bend, then the single tip */}
            <path className="v-rod-wood" d="M-62 118 C-52 70 -24 28 -4 -6 M62 118 C52 72 26 30 4 -6" />
            <path className="v-rod-wood v-rod-tip" d="M0 -4 C-3 -36 3 -66 0 -92" />
            <path className="v-rod-bark" d="M-58 104 l6 -4 M-46 74 l7 -2 M50 92 l-6 -4 M36 58 l-7 -2 M-1 -36 l5 -4 M1 -70 l-5 -3" />
            <circle cy="-96" r="7" className="v-rod-bud" />
          </g>
        </g>
      </svg>
    </div>
  )
}
