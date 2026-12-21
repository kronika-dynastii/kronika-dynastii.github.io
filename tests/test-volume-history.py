"""Run from portal root with python -B tests/test-volume-history.py."""
import copy
import sys
from pathlib import Path
sys.path.insert(0, str(Path("scripts").resolve()))
from ruler_books import collect

for slot in ("P1","P2"):
    history = {}
    player = dict(profile={"character_id":"3"}, report_date="3 maja 880", report_number=4,
                  events=[{"event_id":str(i)} for i in range(3,0,-1)])
    report = {"players":{slot:player}}
    collect(history,report)
    assert len(history[slot]) == 1
    player["volumes"] = [dict(id=str(i),profile={"character_id":str(i)},first=f"{i} maja 880",
                              last=f"{i} maja 880",event_ids=[str(i)]) for i in range(1,4)]
    for _ in range(2):
        collect(history,report)
        assert [[e["event_id"] for e in v["events"]] for v in history[slot]] == [["1"],["2"],["3"]]
    incomplete = copy.deepcopy(report)
    incomplete["players"][slot]["events"].pop()
    collect(history,incomplete)
    assert [len(v["events"]) for v in history[slot]] == [1,1,1]
print("PASS P1/P2: reconstruction, replay and partial snapshot")
