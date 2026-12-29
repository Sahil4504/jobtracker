"""Shared rules for data.json: what may be public, and how rows are checked."""
import json, re
from datetime import datetime, timezone
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data.json"
FIELDS = ("company", "role", "family", "domain", "place", "date")
FAMILIES = ("Data scientist", "AI engineer", "Forward deployed and solutions", "Machine learning engineer",
            "Research", "Software engineer", "Data engineer", "Data analyst")
DOMAINS = ("AI labs and infrastructure", "Business software", "Finance, insurance and accounting", "Healthcare and biotech",
           "Retail, food and consumer", "Cars and robotics", "Energy, climate and materials", "Chips and manufacturing",
           "Education and careers", "Property, construction and home services", "Consulting, legal and public sector",
           "Security and identity", "Social media and advertising")
TOTALS = ("waiting", "interviews", "offers", "rejected")


def key(company):
    return re.sub(r"[^a-z0-9]", "", re.sub(r"\(.*?\)", "", company.lower()))


def load():
    return json.loads(DATA.read_text(encoding="utf-8")) if DATA.exists() else {"updated": "", "totals": dict.fromkeys(TOTALS, 0), "jobs": []}


def save(data):
    jobs = data["jobs"]
    for j in jobs:
        extra = set(j) - set(FIELDS) - {"auto"}
        assert not extra, f"field not allowed in public data: {extra}"
        assert j["company"] and j["role"], "company and role are needed"
        assert j["family"] in FAMILIES, f"unknown family: {j['family']}"
        assert j["domain"] in DOMAINS, f"unknown domain: {j['domain']}"
        assert j["date"] == "" or re.fullmatch(r"\d{4}-\d\d-\d\d", j["date"]), f"bad date: {j['date']}"
        assert not re.search(r"@|https?://|reject|interview", " ".join(map(str, j.values())), re.I), "private detail in a public row"
    assert sum(data["totals"][t] for t in TOTALS) == len(jobs), "totals don't add up to the number of applications"
    jobs.sort(key=lambda j: j["company"].lower())
    jobs.sort(key=lambda j: j["date"], reverse=True)
    data["updated"] = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    DATA.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
