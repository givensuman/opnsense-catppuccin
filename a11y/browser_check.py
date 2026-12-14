#!/usr/bin/env python3
"""Browser-based contrast and focus check for the themes.

Usage: python3 -I a11y/browser_check.py [theme ...]   (default: all generated)
Needs: python3 playwright with Chromium (development only, not part of the release).

Renders a11y/sample.html (common Bootstrap 3 / OPNsense components) with
each theme's build/css/main.css and measures, using the real cascade:
  * text contrast: WCAG ratio against the effective background (4.5:1 for normal
    text, 3:1 for large text)
  * placeholder contrast
  * focus indicators: whether keyboard focus changes outline, shadow, border or
    background of focusable elements

Limits: this is a sample page, not a live OPNsense page. Elements with a
background image or gradient are reported as "needs manual check".
"""

import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
COLLECT_TEXT_JS = (HERE / "collect_text.js").read_text()
FOCUS_STYLE_JS = (HERE / "focus_style.js").read_text()
THEMES = sorted(p.name for p in (ROOT / "dist/themes").glob("catppuccin-*"))


def outline_visible(o):
    st, w, *rest = o.split(" ", 2)
    return st not in ("none", "hidden") and not w.startswith("0")


def check(page, theme):
    css = (ROOT / "dist/themes" / theme / "build/css/main.css").read_text()
    html = (HERE / "sample.html").read_text()
    page.set_viewport_size({"width": 1280, "height": 900})
    page.set_content(html)
    page.add_style_tag(content=css)
    items = page.evaluate(COLLECT_TEXT_JS)
    fails = [i for i in items if i["ratio"] < i["need"]]
    # collapse duplicates
    uniq = {}
    for f in fails:
        k = (f["el"], f["fg"], f["bg"])
        uniq.setdefault(k, f)
    fails = sorted(uniq.values(), key=lambda f: f["ratio"])

    return items, fails


def focus_check(page):
    """Tab through the page with the keyboard and report elements whose style
    does not change when focused (no visible focus indicator)."""
    sels = "a[href], button:not(:disabled), input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled)"
    handles = [h for h in page.query_selector_all(sels) if h.is_visible()]
    for i, h in enumerate(handles):
        h.evaluate("(e, i) => e.setAttribute('data-a11y-i', i)", i)
    before = {i: h.evaluate(FOCUS_STYLE_JS) for i, h in enumerate(handles)}
    page.evaluate("() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0,0); }")
    page.mouse.move(0, 0)
    missing, seen = [], set()
    for _ in range(len(handles) + 5):
        page.keyboard.press("Tab")
        idx = page.evaluate(
            "() => { const e = document.activeElement; return e && e.hasAttribute('data-a11y-i') ? +e.getAttribute('data-a11y-i') : -1; }"
        )
        if idx < 0 or idx in seen:
            continue
        seen.add(idx)
        h = handles[idx]
        after = h.evaluate(FOCUS_STYLE_JS)
        b4 = before[idx]
        changed = (
            outline_visible(after["outline"])
            or after["shadow"] != b4["shadow"]
            or after["border"] != b4["border"]
            or after["bg"] != b4["bg"]
            or after["color"] != b4["color"]
            or after["deco"] != b4["deco"]
        )
        if not changed:
            missing.append(
                h.evaluate(
                    "e => e.tagName.toLowerCase() + (e.className ? '.' + e.className.trim().split(/\\s+/).join('.') : '')"
                )
            )
    return missing, len(seen), len(handles)


def main():
    themes = sys.argv[1:] or THEMES
    report = {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_page()
        for t in themes:
            items, fails = check(page, t)
            missing, tabbed, total = focus_check(page)
            report[t] = {
                "checked": len(items),
                "fail": [{k: (round(v, 2) if isinstance(v, float) else v) for k, v in f.items()} for f in fails],
                "no_focus_indicator": sorted(set(missing)),
            }
            print("=" * 72)
            print(f"{t}: {len(items)} text items checked, {len(fails)} below WCAG AA")
            for f in fails:
                flag = "  [background image: check manually]" if f["image"] else ""
                print(
                    f'  {f["ratio"]:4.2f} (need {f["need"]})  {f["fg"]} on {f["bg"]}  {f["el"][:48]}  "{f["text"]}"{flag}'
                )
            print(
                f"  keyboard focus reached {tabbed} of {total} focusable elements; {len(set(missing))} element types show no visible focus change:"
            )
            for m in sorted(set(missing)):
                print(f"    {m}")
        b.close()
    (ROOT / "dist").mkdir(exist_ok=True)
    (ROOT / "dist" / "a11y-report.json").write_text(json.dumps(report, indent=1))


if __name__ == "__main__":
    main()
