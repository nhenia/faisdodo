# Vespers: to-do

Goal: anyone in New Orleans, grandma or a bartender off shift, finds a confirmed happy hour that's on right now in under 60 seconds.

## Done (2026-12-06, fresh start)
- [x] Fresh branch `vespers` in nhenia/faisdodo, built from the Clutched (moystermoi) engine
- [x] Dataset: 50 audit bars checked against their own sites; 13 confirmed, 3 leads, 30 on the call list
- [x] Every confirmed bar mapped with the US Census geocoder
- [x] Look: black night, bone ink, Spanish moss, one moon (full = something lit), blackletter wordmark
- [x] Rod (default), Map, List, details sheet with proof; welcome only on first visit
- [x] "Only what's lit": leads never glow; confirmations older than 21 days fade to Call first
- [x] Data robot (map, Orleans Parish fence, link check, page fingerprints) and verify-happy-hours skill
- [x] Verified: 9 logic/data tests, typecheck, build, 38 browser checks (phone + desktop, axe audit)

## Next
- [ ] Merge the pull request, then Settings → Pages → Source: GitHub Actions
- [ ] Phone round: the call list (`data/call-list.json`) and the 3 leads, with the Launch Kit script
- [ ] Weekly Y/N text check-in (agent turns replies into updates). Needs an SMS number and a decision on the provider
- [ ] Public corrections list after a month's grace (decided, not built)
- [ ] Copper Vine, Couvant, Bacchanal, Lüke, Cane & Table, Maypop, Toups: ask for their specials (sites post times only)
- [ ] Toups Meatery: its site lists two sets of opening hours; ask which is right
- [ ] Costera: which days is 4–6 pm?
- [ ] Decide where "Report a mistake" goes (now a GitHub issue; a form or text line would suit bartenders better)
- [ ] Rename the repo to `vespers` (GitHub Settings → rename) so the address reads nhenia.github.io/vespers

## Lessons
- The sandbox can't reach map tiles or the Census geocoder; the web-fetch tool can. The robot runs for real in GitHub Actions.
- Most bar sites post happy-hour times but not the specials. The app says "Specials aren't posted. Ask at the bar." rather than guessing.
