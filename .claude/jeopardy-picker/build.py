"""Turn bank.md (+ movies.json if present) into questions.json for the picker."""
import json, re, os, hashlib

FIXED = {
    "Tradition Tradition": {"value": 400, "question": "How many calories are in five homemade chocolate chip cookies, each 2¼ inches in diameter, and one 16-ounce glass of whole milk?", "answer": "688 (5 × 78 + 298)"},
    "The Grinch": {"value": 500, "question": "How much money was spent on the production of the live-action Grinch (2000)?", "answer": "$123 million"},
    "Christmas Capitalism": {"value": 300, "question": "According to the NORAD Santa Tracker, how tall is Santa?", "answer": "57 (inches)"},
}
ITEM = re.compile(r"^- \[[ x]\] (?:\*\*\$(\d+)\*\* )?(.*?) — \*(.*?)\*(?: · \[source\]\(<?(.*?)>?\))?(.*)$")

cats, cur = [], None
for line in open("bank.md", encoding="utf-8"):
    line = line.rstrip("\n")
    if line.startswith("## "):
        cur = {"title": line[3:], "items": []}
        cats.append(cur)
    elif cur and line.startswith("Least solid:"):
        cur["note"] = line
    elif cur and (m := ITEM.match(line)):
        v, q, a, src, extra = m.groups()
        item = {"value": int(v) if v else None, "question": q.strip(), "answer": a.strip()}
        if src: item["source"] = src
        if extra.strip(): item["note"] = extra.strip(" ()")
        if not v or a.startswith("your "):
            item["fill"] = True
            item["answer"] = ""
        cur["items"].append(item)

# Extra questions appended to a category (appended, so saved picks keep their indexes).
if os.path.exists("extras.json"):
    for c in cats:
        c["items"] += json.load(open("extras.json")).get(c["title"], [])

# Harder questions researched to fill gaps, shown first in the picker marked NEW.
if os.path.exists("gaps.json"):
    gaps = json.load(open("gaps.json"))
    for c in cats:
        c["items"] += gaps.get(c["title"], [])

if False and os.path.exists("movies.json"):  # Christmas Movies dropped from the board
    cats.append({"title": "Christmas Movies", **json.load(open("movies.json"))})

if os.path.exists("war.json"):
    cats.append({"title": "War on Christmas", **json.load(open("war.json"))})

# The latest batch of new questions: always shown, first in each category, marked NEW.
if os.path.exists("batch2.json"):
    batch = json.load(open("batch2.json"))
    for c in cats:
        c["items"] += [{**it, "new": True} for it in batch.get(c["title"], [])]

# Stable ids so saved picks survive questions being added, removed or reordered.
for c in cats:
    for it in c["items"]:
        it["id"] = hashlib.sha1((c["title"] + "|" + it["question"]).encode()).hexdigest()[:10]

# Keep only questions picked in the saved board (saves/latest.json); the full bank goes to questions-full.json.
json.dump(cats, open("questions-full.json", "w"), ensure_ascii=False, indent=1)
if os.path.exists("saves/latest.json"):
    s = json.load(open("saves/latest.json"))
    keep = set(s.get("liked", {})) | set(s.get("edits", {}))  # picked, or edited by you
    for c in cats:
        c["items"] = [it for it in c["items"] if it["id"] in keep or it.get("new")]

json.dump(cats, open("questions.json", "w"), ensure_ascii=False, indent=1)
for c in cats:
    print(c["title"], len(c["items"]))
