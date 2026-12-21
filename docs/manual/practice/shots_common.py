"""Shared helpers for the manual's screenshots against the manual's copy (:5182)."""
import os
from datetime import datetime, timedelta, timezone
BASE = "http://localhost:5182"
PW = "GarageDesk#2026"
IMG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "img")
COLOMBO = timezone(timedelta(hours=5, minutes=30))

def local(dt):
    return dt.strftime("%Y-%m-%dT%H:%M")

def colombo_now():
    return datetime.now(COLOMBO).replace(tzinfo=None)

async def open_as(p, email):
    b = await p.chromium.launch(channel="msedge")
    ctx = await b.new_context(viewport={"width": 1366, "height": 820}, timezone_id="Asia/Colombo", locale="en-GB")
    pg = await ctx.new_page()
    pg.on("pageerror", lambda e: print("PAGEERROR", str(e)[:200]))
    await pg.goto(BASE + "/login", timeout=120000)
    await pg.fill("input[type=email]", email)
    await pg.fill("input[type=password]", PW)
    await pg.keyboard.press("Enter")
    await pg.wait_for_url(lambda u: "/login" not in u, timeout=60000)
    await pg.wait_for_timeout(1500)
    return b, pg

async def shot(pg, name, full=False, wait=900):
    await pg.wait_for_timeout(wait)
    await pg.screenshot(path=os.path.join(IMG, name + ".jpg"), type="jpeg", quality=82, full_page=full)
    print("shot", name)

def dialog(pg):
    return pg.locator("dialog[open]")
async def ask_parts(pg, query, pick_text, name, qty="1"):
    main_ = pg.locator("main")
    await main_.get_by_role("button", name="Ask for parts").click()
    d = dialog(pg)
    await d.get_by_label("Search stock").fill(query); await pg.wait_for_timeout(1500)
    sel = d.get_by_label("Part")
    opts = await sel.locator("option").all_inner_texts(); print("options", opts)
    await sel.select_option(label=[o for o in opts if pick_text in o][0])
    await d.get_by_label("Quantity").fill(qty)
    if name: await shot(pg, name)
    await d.get_by_role("button", name="Ask the stores").click(); await pg.wait_for_timeout(1500)

