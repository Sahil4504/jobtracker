"""Rebuild data.json from the private tracker export.

    python3 tools/build_data.py <folder with batch-*.json>

Only company, role, group, domain, place and date are copied. Results are kept
as totals, so the site never says which company answered or how. Applications
added from email and not in the tracker yet are kept.
"""
import json, sys
from pathlib import Path
from site_data import FIELDS, load, same, save

rows = [r for f in sorted(Path(sys.argv[1]).glob("batch-*.json")) for r in json.loads(f.read_text(encoding="utf-8"))["rows"]]
sent = [r for r in rows if r["submitted"] == "yes"]
assert sent, "no submitted applications found"
jobs = [dict(zip(FIELDS, (r["company"], r["role"], r["family"], r["domain"], r["place"], r["applied"] or ""))) for r in sent]
status = [r["status"] for r in sent]
totals = {"waiting": status.count("Waiting for reply"), "interviews": status.count("Interview"), "offers": status.count("Offer"), "rejected": status.count("Rejected")}
kept = [j for j in load()["jobs"] if j.get("auto") and not any(same(j["company"], k["company"]) for k in jobs)]
totals["waiting"] += len(kept)
save({"totals": totals, "jobs": jobs + kept})
print(f"{len(jobs)} from the tracker, {len(kept)} kept from email, totals {totals}")
