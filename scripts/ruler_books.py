import json
import subprocess
from pathlib import Path

BASE = "498a3ad6276e6307c4bf40a1edfb7030c71e95f7"


def git(*args):
    return subprocess.check_output(["git", *args])


MONTHS = "stycznia lutego marca kwietnia maja czerwca lipca sierpnia września października listopada grudnia".split()


def report_day(value):
    parts = str(value).split()
    if len(parts) == 3 and parts[1] in MONTHS and parts[0].isdigit() and parts[2].isdigit():
        return int(parts[2]), MONTHS.index(parts[1])+1, int(parts[0])
    return ()


COUNTERS = {
    "grandchildren_born": ("grandchild_born", "Narodziny wnuków"),
    "children_married": ("child_married", "Małżeństwa dzieci"),
    "child_deaths": ("child_died", "Zgony dzieci"),
    "grandchild_deaths": ("grandchild_died", "Zgony wnuków"),
    "marriages": ("married", "Małżeństwa władcy"),
    "spouse_deaths": ("spouse_died", "Zgony małżonków"),
    "heir_deaths": ("heir_died", "Zgony dziedziców"),
    "faith_changes": ("faith_changed", "Zmiany wiary"),
    "culture_changes": ("culture_changed", "Zmiany kultury"),
    "titles_created": ("title_created", "Utworzone tytuły"),
    "titles_gained": ("title_gained", "Zdobyte tytuły"),
    "wars_won": ("war_won", "Wygrane wojny"),
    "wars_lost": ("war_lost", "Przegrane wojny"),
    "successions": ("succession", "Sukcesja"),
}


def report_changes(slot, player, previous, events):
    """Use report dates for undated changes, never infer an exact event date."""
    for field, (kind, label) in COUNTERS.items():
        before = previous.get("statistics", {}).get(field)
        after = player.get("statistics", {}).get(field)
        if not isinstance(before, int) or not isinstance(after, int) or after <= before:
            continue
        if any(event.get("type") == kind and report_day(previous["last"]) < report_day(event.get("date")) <= report_day(player["report_date"]) for event in events):
            continue
        date = player["report_date"]
        yield {
            "event_id": f"{slot}:counter:{field}:{date}", "type": kind, "date": date,
            "type_label": label, "attributes": {"source": "report_delta", "between_rulers": previous["id"] != str(player["profile"]["character_id"]) and kind != "succession"},
            "chronicle": {"title": label + " · stan z raportu",
                          "text": f"Od raportu z {previous['last']} licznik wzrósł z {before} do {after}. Dokładna data zdarzenia jest nieznana."},
        }


def collect(archive, data):
    for slot, player in data["players"].items():
        profile = player.get("profile") or {}
        identifier = str(profile.get("character_id") or "")
        if not identifier:
            continue
        volumes = archive.setdefault(slot, [])
        prior = volumes[-1] if volumes else None
        if prior and report_day(player["report_date"]) < report_day(prior["last"]):
            continue
        # Schema 2 provides authoritative assignments. Rebuild only complete snapshots.
        supplied = player.get("volumes") or []
        if supplied and str(supplied[-1]["id"]) == identifier:
            by_id = {e["event_id"]: e for e in player.get("events", [])}
            keys = [k for v in supplied for k in v["event_ids"]]
            old = {e["event_id"] for v in volumes for e in v["events"]}
            if (len(keys) == len(set(keys)) and set(keys) == set(by_id)
                    and old.issubset(by_id) and all(v.get("profile") for v in supplied)):
                archive[slot] = []
                for item in supplied:
                    v = dict(item)
                    v["id"] = str(v["id"])
                    v["events"] = [by_id[k] for k in v.pop("event_ids")]
                    portrait = (player.get("portraits") or {}).get(v["id"])
                    if portrait:
                        v["portrait"] = portrait
                    archive[slot].append(v)
                archive[slot][-1].update(last=player["report_date"], profile=profile,
                                         statistics=player.get("statistics", {}), report=player.get("report_number"))
                continue
        if not volumes or volumes[-1]["id"] != identifier:
            volumes.append({"id": identifier, "first": player["report_date"], "events": []})
        volume = volumes[-1]
        previous = volume.get("profile", {})
        raw_number = str(player.get("report_number", ""))
        number = int(raw_number) if raw_number.isdecimal() else None
        previous_number = volume.get("report")
        events = list(player.get("events", []))
        seen = {e["event_id"] for v in volumes for e in v["events"]}
        incoming_types = {e.get("type") for e in events if e["event_id"] not in seen}
        day = report_day(player["report_date"])
        last_day = report_day(volume.get("last"))
        numbered = number is not None and previous_number is not None
        newer = number > previous_number if numbered else day > last_day and bool(last_day)
        if prior and day > report_day(prior["last"]):
            events.extend(report_changes(slot, player, prior, events.copy()))
        volume["statistics"] = player.get("statistics", {})
        if newer:
            for field, event_type, label in [
                ("heir", "heir_changed", "Zmiana dziedzica"),
                ("dynasty_head", "dynasty_head_changed", "Zmiana głowy dynastii"),
            ]:
                key = field + "_id"
                old, new = previous.get(key), profile.get(key)
                if old and new and str(old) != str(new) and event_type not in incoming_types:
                    events.append({
                        "event_id": f"{slot}:report:{number if numbered else day}:{identifier}:{event_type}",
                        "type": event_type, "date": player["report_date"], "type_label": label,
                        "chronicle": {"title": label, "text": (
                            f'W poprzednim raporcie: {previous.get(field) or old}. '
                            f'W tym raporcie: {profile.get(field) or new}.'
                        )},
                    })
        volume["report"] = number
        volume.update(profile=profile, last=player["report_date"])
        portrait = (player.get("portraits") or {}).get(identifier)
        if portrait:
            volume["portrait"] = portrait
        for event in events:
            if event["event_id"] not in seen:
                volume["events"].append(event)
                seen.add(event["event_id"])


def main():
    for path in Path("data/kampanie/kd").glob("*/campaign.json"):
        archive = {}
        name = path.as_posix()
        commits = git("rev-list", "--first-parent", "--reverse", BASE + "..HEAD", "--", name).decode().splitlines()
        for rev in [BASE, *commits]:
            result = subprocess.run(["git", "show", rev + ":" + name], capture_output=True)
            if result.returncode == 0:
                data = json.loads(result.stdout.decode("utf-8-sig"))
                if str(data["campaign"].get("public_id", data["campaign"]["id"])) == path.parent.name:
                    collect(archive, data)
        path.with_name("ksiegi.json").write_text(json.dumps(archive, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()

