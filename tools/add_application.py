"""Add one application to data.json, unless that company is already there recently.

    python3 tools/add_application.py --company "Acme" --role "AI Engineer" \
        --family "AI engineer" --domain "Business software" --place "New York" --date 2026-12-30
"""
import argparse
from datetime import date
from site_data import DOMAINS, FAMILIES, key, load, save

p = argparse.ArgumentParser()
p.add_argument("--company", required=True)
p.add_argument("--role", required=True)
p.add_argument("--family", required=True, choices=FAMILIES)
p.add_argument("--domain", required=True, choices=DOMAINS)
p.add_argument("--place", required=True, help="US state name, or 'Remote or anywhere in the US'")
p.add_argument("--date", required=True, type=date.fromisoformat)
a = p.parse_args()
assert a.date <= date.today(), "that date is in the future"
data = load()
for j in data["jobs"]:
    if key(j["company"]) == key(a.company) and (not j["date"] or abs((a.date - date.fromisoformat(j["date"])).days) <= 7):
        print(f"skipped: {j['company']} is already listed ({j['date'] or 'no date'})")
        break
else:
    data["jobs"].append({"company": a.company, "role": a.role, "family": a.family, "domain": a.domain, "place": a.place, "date": a.date.isoformat(), "auto": True})
    data["totals"]["waiting"] += 1
    save(data)
    print(f"added: {a.company}")
