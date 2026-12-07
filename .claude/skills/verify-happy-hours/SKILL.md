---
name: verify-happy-hours
description: Re-check Vespers' happy hours in src/deals.json against each bar's own words, and work the call list. Use for the scheduled check, or when asked to "verify", "refresh" or "re-check" the happy hours.
---

# Verify happy hours

Vespers only lights a bar when the **bar itself** confirmed its happy hour in the last 21 days
(`DEAL_STALE_AFTER_DAYS` in `src/vespers/logic.ts`). After that it fades to "call first" on its
own. This check is what keeps bars lit. A wrong happy hour sends someone across town for nothing:
never guess, never fill a gap from memory, never upgrade a lead because it sounds right.

## 1. Pick today's batch

Read `src/deals.json`. Check **6 venues**: every id in `checks.brokenLinks` and `checks.changedPages`
first, then confirmed venues with the oldest `verified` date, then leads (`confidence: "lead"`).
If asked for a full re-check, do all of them. Also read `data/call-list.json`: pick **2** bars
from it and look for a happy hour on their own site.

## 2. Sources, most to least trusted

1. The bar's staff, by phone or the weekly text (`source: "phone: <first name, role>"`).
2. The bar's own website: happy hour page, menu, hours.
3. The bar's own Instagram or Facebook, posted in the last 60 days.
4. Press, tourism sites, listings (neworleans.com, Eater, Where Y'at, OpenTable, Yelp): **leads only**.
   A lead can be listed with `confidence: "lead"` and no `verified` date. It is never lit.

Fetch `source`, then `website`. Search once for closure (`"<name>" New Orleans closed`).
Stay inside Orleans Parish: no Kenner, Metairie, Chalmette, Gretna or other suburbs.

## 3. Decide

- **Confirmed**: a tier 1–3 source shows the same days, times and specials. Set `verified` to today,
  `confidence: "confirmed"`, and point `source` at the page that shows it.
- **Changed**: a tier 1–3 source shows something different. Change only those fields, set `verified`
  and `source`. Happy hour gone: `days: [], start: null, end: null, deal: "", price: null`.
  Bar closed: remove it.
- **Can't confirm**: leave the entry and its `verified` date alone. It fades on its own. Put it on the
  call list for the person with the reason.
- Times posted but no specials: keep `deal: ""` (the app says "Specials aren't posted").
  Specials posted but no times: `hhUnposted` with what's known, `days: []`.
- New bar from the call list confirmed on its own site: add it (copy an entry, unique `id`,
  real coordinates or leave `lat`/`lng` out for the robot), and drop it from `data/call-list.json`.

## 4. Finish

Set top-level `updated` to the **oldest** `verified` date among confirmed venues. Run
`pnpm test` (fix the data, not the tests).

## 5. Deliver

Rebase on `origin/main` first.
- Only confirmations: commit to `main` as `data: confirmed <N> happy hours (<date>)` and push.
- Any change, addition or removal: branch `data/check-<date>`, push, open a pull request through the
  REST API (`gh pr create` is blocked in these sessions):
  `gh api repos/nhenia/faisdodo/pulls -f title="Happy hour changes <date>" -f head="data/check-<date>" -f base=main -F body=@body.md`.
  Body in plain words: a table (Bar | Was | Now | Proof link), then confirmations, then the call list.
- End with one line, which becomes the phone notification:
  `Checked 6 · 4 still lit · 1 change waiting for your OK · call Tujague's (only press says daily 3–5)`.
  Never say a bar was checked unless its page was actually read.
