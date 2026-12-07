"""Browser checks for Vespers on a phone-sized and a desktop screen.

Usage: python tests/e2e.py http://localhost:4173/
Fakes the clock (Monday 4:30 pm and Monday 2 am in New Orleans) and the location (Jackson Square).
"""
import asyncio
import sys

from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173/"
EVENING = "2026-12-07T22:30:00Z"  # Mon 4:30 pm in New Orleans
DEAD_OF_NIGHT = "2026-12-08T08:00:00Z"  # Tue 2 am
failures: list[str] = []


def check(ok: bool, what: str):
    print(("ok   " if ok else "FAIL ") + what)
    if not ok:
        failures.append(what)


async def run(p, width: int, height: int):
    b = await p.chromium.launch()
    ctx = await b.new_context(
        viewport={"width": width, "height": height},
        geolocation={"latitude": 29.9575, "longitude": -90.063},
        permissions=["geolocation"],
    )
    page = await ctx.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.clock.install(time=EVENING)
    await page.goto(URL)
    tag = f"[{width}px]"

    check(await page.get_by_role("button", name="Follow the rod").is_visible(), f"{tag} first visit shows the welcome")
    check("lit right now" in await page.inner_text("body"), f"{tag} welcome says how many are lit")
    await page.get_by_role("button", name="Follow the rod").click()
    await page.wait_for_timeout(800)
    body = await page.inner_text("body")
    check("Lit now" in body, f"{tag} the rod finds a lit bar")
    check("where you are" in body, f"{tag} uses the device location")
    href = await page.get_by_role("link", name="Walk there").first.get_attribute("href")
    check(bool(href) and "travelmode=walking" in href, f"{tag} Walk there opens walking directions")

    await page.get_by_role("button", name="Details").click()
    await page.wait_for_timeout(300)
    dialog = page.locator("dialog[open]")
    check(await dialog.count() == 1, f"{tag} details sheet opens")
    check("Confirmed on the bar's own" in await dialog.inner_text(), f"{tag} sheet shows the proof")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    check(await page.locator("dialog[open]").count() == 0, f"{tag} Escape closes the sheet")

    await page.get_by_role("button", name="List").click()
    lst = await page.inner_text(".v-list")
    check("Lit now" in lst and "Call first" in lst, f"{tag} list groups lit and call-first bars")
    check(lst.index("Lit now") < lst.index("Call first"), f"{tag} lit bars come first")
    check("Tujague" in lst.split("Call first")[1], f"{tag} a press-only lead is under Call first, not lit")

    await page.get_by_role("button", name="Map").click()
    await page.wait_for_timeout(500)
    check(await page.locator(".v-pin.is-lit").count() > 0, f"{tag} lit bars glow on the map")

    # Accessibility audit (axe-core) on the list view and the open sheet.
    await page.get_by_role("button", name="List").click()
    await page.add_script_tag(path="node_modules/axe-core/axe.min.js")
    result = await page.evaluate("axe.run(document, {runOnly: ['wcag2a','wcag2aa','wcag21aa']}).then(r => r.violations.map(v => v.id + ': ' + v.nodes.length))")
    check(not result, f"{tag} axe: no WCAG A/AA violations {result}")
    await page.locator(".v-row").first.click()
    await page.wait_for_timeout(300)
    result = await page.evaluate("axe.run(document.querySelector('dialog[open]'), {runOnly: ['wcag2a','wcag2aa','wcag21aa']}).then(r => r.violations.map(v => v.id + ': ' + v.nodes.length))")
    check(not result, f"{tag} axe: details sheet clean {result}")
    await page.keyboard.press("Escape")

    sideways = await page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
    check(not sideways, f"{tag} no sideways scrolling")
    small = await page.evaluate(
        """[...document.querySelectorAll('button, a')].filter(e => { const r = e.getBoundingClientRect();
           return r.width && r.height && !e.closest('.leaflet-control-attribution, p') && (r.height < 44) }).map(e => e.textContent.trim())"""
    )
    check(not small, f"{tag} every button and standalone link is at least 44px tall {small[:4]}")

    # Second visit at 2 am: straight to the app, nothing lit, says so honestly.
    page2 = await ctx.new_page()
    await page2.clock.install(time=DEAD_OF_NIGHT)
    await page2.goto(URL)
    await page2.wait_for_timeout(600)
    body2 = await page2.inner_text("body")
    check("Follow the rod" not in body2, f"{tag} returning visitors skip the welcome")
    check("Nothing's lit" in body2 or "Next to light" in body2, f"{tag} at 2 am the rod says nothing is lit")

    check(not errors, f"{tag} no script errors {errors[:2]}")
    await b.close()


async def main():
    async with async_playwright() as p:
        await run(p, 390, 844)
        await run(p, 1280, 900)
    print(f"\n{'ALL PASSED' if not failures else f'{len(failures)} FAILED'}")
    sys.exit(1 if failures else 0)


asyncio.run(main())
