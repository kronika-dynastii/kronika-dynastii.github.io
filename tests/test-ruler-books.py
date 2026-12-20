"""Run from the repository root with Playwright and Chrome installed."""
import copy
import functools
import http.server
import json
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path("scripts").resolve()))
from ruler_books import collect

base = json.loads(Path("data/kampanie/kd/10/campaign.json").read_text("utf-8-sig"))
archive = {}
for slot, player in base["players"].items():
    player["report_date"]="1 maja 877"
    player["events"] = [{"event_id": slot+"-1", "type":"child_born","date": "1 maja 877", "type_label": "Pierwszy wpis "+slot}]
collect(archive, base)
latest = copy.deepcopy(base)
for slot, player in latest["players"].items():
    player["report_number"]="26_plus"
    player["profile"].update(character="Następca "+slot, character_id="nowy-"+slot)
    player["report_date"] = "2 maja 878"
    player["events"].append({"event_id": slot+"-2", "type":"succession","date": player["report_date"], "type_label": "Drugi wpis "+slot})
collect(archive, latest)
collect(archive, latest)
for slot, volumes in archive.items():
    assert len(volumes)==2 and [len(v["events"]) for v in volumes]==[1,1]
# Two reports for the same ruler can document a new heir and a new dynasty head.
changes = copy.deepcopy(latest)
for slot, player in changes["players"].items():
    player["report_number"] = "26_plus"
    player["report_date"]="3 maja 878"
    player["statistics"]["grandchildren_born"]+=1
    player["profile"].update(heir_id="901", heir="Nowy dziedzic", dynasty_head_id="902", dynasty_head="Nowa głowa")
    player["events"].extend([
        {"event_id": slot+"-council", "type":"council_joined", "date":player["report_date"], "type_label":"Wejście do rady"},
        {"event_id": slot+"-test", "type":"title_lost", "is_test":True, "date":player["report_date"], "type_label":"Test utraty"},
    ])
collect(archive, changes)
collect(archive, changes)
for slot, volumes in archive.items():
    for kind in ["heir_changed", "dynasty_head_changed","grandchild_born"]:
        assert sum(e.get("type")==kind for e in volumes[-1]["events"])==1
latest=changes
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome")
    page=browser.new_page()
    errors=[]
    page.on("pageerror",lambda error: errors.append(str(error)))
    for name,payload in [("campaign.json",latest),("ksiegi.json",archive)]:
        page.route("**/10/"+name+"*",lambda route,request,payload=payload: route.fulfill(json=payload))
    page.goto(f"http://127.0.0.1:{server.server_port}/ksiega.html?kampania=slezanie#kroniki")
    for number in [1,2]:
        if number==2:
            page.set_viewport_size({"width":390,"height":844})
            page.locator('[data-slot="2"]').click()
        slot="P"+str(number)
        books=page.locator("#volumes button")
        books.first.wait_for()
        assert books.count()==2
        for index,label,other in [(0,"Pierwszy","Drugi"),(1,"Drugi","Pierwszy")]:
            books.nth(index).click()
            if number==2:
                assert page.locator(".spread .page").count()==1
                page.locator("#next").click()
            if index==1:
                assert page.locator(".contents-link").filter(has_text="Dwór i polityka · Wejście do rady").count()==1
                assert page.locator(".contents-link").filter(has_text="Test utraty").count()==0
            content=""
            while True:
                content+=page.locator(".spread").inner_text()
                if page.locator("#next").is_disabled():break
                page.locator("#next").click()
            assert label+" wpis "+slot in content and other+" wpis" not in content
            page.locator("#close").click()
        page.locator("[data-id= dynasty]").click()
        if number==2: page.locator("#next").click()
        index=page.locator(".contents-link").filter(has_text="Drugi wpis "+slot)
        assert index.count()==1 and not page.locator(".contents-link").filter(has_text="Pierwszy wpis").count()
        for label in ["Zmiana dziedzica","Zmiana głowy dynastii"]:
            assert page.locator(".contents-link").filter(has_text="Sukcesja · "+label).count()==1
        assert page.locator(".contents-link").filter(has_text="Wejście do rady").count()==0
        index.click()
        assert page.locator("article:focus h3").inner_text()=="Drugi wpis "+slot
        page.locator("#close").click()
    assert not errors, errors
    browser.close()
server.shutdown()
print("PASS: P1 i P2, sukcesja, zachowanie wpisow, ponowny import, szeroki i waski ekran.")
