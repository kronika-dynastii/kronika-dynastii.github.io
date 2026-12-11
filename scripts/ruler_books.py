import json
import subprocess
from pathlib import Path

BASE = "498a3ad6276e6307c4bf40a1edfb7030c71e95f7"


def git(*args):
    return subprocess.check_output(["git", *args])


def collect(archive, data):
    for slot, player in data["players"].items():
        profile = player.get("profile") or {}
        identifier = str(profile.get("character_id") or "")
        if not identifier:
            continue
        volumes = archive.setdefault(slot, [])
        if not volumes or volumes[-1]["id"] != identifier:
            volumes.append({"id": identifier, "first": player["report_date"], "events": []})
        volume = volumes[-1]
        volume.update(profile=profile, last=player["report_date"])
        portrait = (player.get("portraits") or {}).get(identifier)
        if portrait:
            volume["portrait"] = portrait
        seen = {e["event_id"] for v in volumes for e in v["events"]}
        for event in player.get("events", []):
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

