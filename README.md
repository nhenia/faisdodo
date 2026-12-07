# Vespers

New Orleans happy hours. Only the ones the bar itself confirmed.

Open it and a willow dowsing rod swings toward the nearest bar whose happy hour is on **right now**. Tap *Walk there* and Google Maps walks you in. The moon in the corner is full when something near you is lit and a thin crescent when nothing is.

This is a fresh start (Dec 2026). It replaces the Fais DoDo build in this repo. The engine (New Orleans clock, happy-hour windows, opening hours, walking time, offline copy) comes from the Clutched oyster app, [nhenia/moystermoi](https://github.com/nhenia/moystermoi). The look, the data and the dowsing rod are new.

Live site, once this branch is merged and Pages is on: `https://nhenia.github.io/faisdodo/`

## What it does

- **First visit:** a welcome screen (moon, Spanish moss, how many bars are lit right now). *Follow the rod* asks for location. *Start from Jackson Square* doesn't.
- **Every visit after:** straight into the rod.
- **Rod:** points at the nearest lit bar, or the next to light today. North is the top of the dial; *Turn the rod with my phone* uses the phone's compass instead. When nothing is lit, the rod hangs slack and says so.
- **Map:** the street map after dark. Glowing moons are lit, half-moons light later today, rings are not tonight, dashed rings mean call first.
- **List:** Lit now, Lights later today, Not tonight, Call first.
- **Details:** today's special, hours, Walk there, Call, Website, and the proof: which page the happy hour came from and on what date.
- Always New Orleans time. Works offline after the first visit. Installs to a phone's home screen.

## The one rule: only what's lit

| What we know | What the app shows |
|---|---|
| The bar's own website or staff said it, in the last 21 days | Lit (when it's on) |
| Same, but more than 21 days ago | Faded to **Call first** automatically |
| Only press, a tourism site or a listing says it | **Call first**, never lit |
| Nothing found | Not in the app. It's on the call list. |

## The data (`src/deals.json`)

Built 2026-12-06 from the 50 bars in the *Happy Hour Accuracy Audit* sheet. Each bar's own website was read that day.

- **13 confirmed** on the bar's own site: Muriel's, Kingfish, Cane & Table, Lüke, Copper Vine, Couvant, Maypop, Bacchanal, Toups Meatery, Pizza Domenica, Costera, Bywater American Bistro, Cooter Brown's.
- **3 leads**, press only, shown as Call first: Broussard's, Tujague's, Effervescence.
- **30 on the call list** (`data/call-list.json`): no happy hour on their own site, or the site couldn't be read. Call them with the script in the *Vespers Launch Kit*.

Each entry:

```json
{
  "id": "kingfish",
  "name": "Kingfish",
  "area": "French Quarter",
  "address": "337 Chartres St, New Orleans, LA 70130",
  "lat": 29.95459, "lng": -90.06639,
  "kind": ["cocktails", "wine", "beer", "food"],
  "price": 5,
  "deal": "$6 French 75, $7 Sazerac, ...",
  "days": [1, 2, 3, 4],
  "start": "16:00", "end": "18:00",
  "hours": ["09:00-22:00", "11:00-21:00", "..."],
  "phone": "(504) 598-5005",
  "website": "https://www.kingfishneworleans.com/",
  "source": "https://www.kingfishneworleans.com/happy-hour/",
  "verified": "2026-12-06",
  "confidence": "confirmed"
}
```

- `days`: 0 = Sunday … 6 = Saturday. Times are 24-hour (`"15:00"`). A window past midnight ends earlier than it starts.
- `hours`: seven days, **Sunday first**. `"closed"`, `null` if not posted, or two windows joined by a comma.
- `price`: the cheapest posted happy-hour price, or `null`. `deal: ""` when the bar posts times but not specials.
- `byDay`: a different special each day, `{ "1": "Half-price pitchers" }`.
- `hhUnposted`: the bar has a happy hour but doesn't post the times.
- Confirmed by phone? `"source": "phone: Dana, bar manager"` and today's date in `verified`.
- New bar: copy an entry, give it a unique `id`. Leave `lat`/`lng` out and the robot maps it.

## Keeping it true

- **Data robot** (`.github/workflows/refresh-data.yml`, Mondays and Thursdays and on every data change): maps missing addresses, fences everything to Orleans Parish (a Metairie bar fails the run), checks every source link, fingerprints each happy-hour page, and opens a *Happy hours to re-check* issue. It never edits happy hours.
- **Check skill** (`.claude/skills/verify-happy-hours/SKILL.md`): the checklist Claude follows to re-confirm 6 bars at a time against their own sites, open a pull request for anything that changed, and work 2 bars off the call list.
- **Weekly text check-in** with each bar's bartender or manager (Y/N): planned, not built yet. See `tasks/todo.md`.

## Running it

```
pnpm install
pnpm dev          # local preview
pnpm test         # logic + data checks
pnpm typecheck
pnpm build && pnpm preview --port 4173
python tests/e2e.py http://localhost:4173/   # phone + desktop browser checks, accessibility audit
```

Deploys to GitHub Pages from `main` (Settings → Pages → Source: GitHub Actions). The deploy stops if any test fails.
