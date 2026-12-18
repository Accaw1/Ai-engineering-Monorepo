"""Load validated Brasaland legacy incidents into the central incident database."""
from __future__ import annotations
import argparse, csv, sys
from datetime import datetime, timezone
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path: sys.path.insert(0,str(ROOT))
from packages.shared.incident_validation import REQUIRED_HEADERS, validation_errors
from services.api.app.domains.incidents.models import BRANCHES
from services.api.app.domains.incidents.incident_store import insert_seed_if_new

STATUS_MAP={"OPEN":"open","CLOSED":"resolved","DISCARDED":"discarded"}
CATEGORY_MAP={"CUSTOMER_COMPLAINT":"customer_complaint","EQUIPMENT":"equipment_failure","SUPPLY":"supply_issue","FOOD_QUALITY":"customer_complaint","STAFF":"staff_issue"}
BRANCH_MAP={"COL-01":"medellin_centro","COL-02":"medellin_laureles","COL-03":"medellin_envigado","COL-04":"medellin_bello","COL-05":"medellin_itagui","COL-06":"bogota_chapinero","COL-07":"bogota_usaquen","COL-08":"cali_granada","COL-09":"barranquilla_norte","COL-10":"central","FLA-01":"miami_doral","FLA-02":"miami_hialeah","FLA-03":"miami_kendall","FLA-04":"orlando_international"}
DEFAULT_CSV=ROOT/"scripts"/"incidents-brasaland.csv"
def seed(csv_path: Path=DEFAULT_CSV) -> tuple[int,int,list[str]]:
    inserted=0; skipped=0; problems=[]; seen=set()
    with csv_path.open("r",encoding="utf-8-sig",newline="") as source:
        reader=csv.DictReader(source)
        if not reader.fieldnames: raise ValueError("The CSV is empty or has no header row.")
        reader.fieldnames=[header.strip() for header in reader.fieldnames]
        missing=[field for field in REQUIRED_HEADERS if field not in reader.fieldnames]
        if missing: raise ValueError("Missing required CSV columns: "+", ".join(missing))
        for number,row in enumerate(reader,start=2):
            errors=validation_errors(row); csv_id=(row.get("incident_id") or row.get("ticket_id") or "").strip()
            if csv_id and csv_id in seen: errors.append("duplicate_incident_id")
            if csv_id: seen.add(csv_id)
            if errors:
                problems.append(f"Row {number}: {', '.join(errors)}"); skipped+=1; continue
            description=row["description"]
            title=description[:120].strip()
            if not title:
                problems.append(f"Row {number}: empty_title"); skipped+=1; continue
            location=(row.get("location_id") or "").strip()
            branch=BRANCH_MAP.get(location,"central")
            if branch not in BRANCHES:
                problems.append(f"Row {number}: unmapped_branch"); skipped+=1; continue
            created=datetime.strptime(row["date"].strip(),"%Y-%m-%d").replace(tzinfo=timezone.utc).isoformat()
            values={"title":title,"description":description,"category":CATEGORY_MAP[row["category"].strip()],"status":STATUS_MAP[row["status"].strip()],"origin":"customer","branch":branch,"created_at":created,"updated_at":created}
            try:
                if insert_seed_if_new(values,csv_id): inserted+=1
                else: skipped+=1
            except Exception as exc:
                problems.append(f"Row {number}: could not be inserted ({type(exc).__name__})"); skipped+=1
    print(f"Seed complete: {inserted} inserted, {skipped} skipped.")
    if problems:
        print("Invalid or duplicate records:")
        for problem in problems: print(f"- {problem}")
    return inserted,skipped,problems
def main():
    parser=argparse.ArgumentParser(description=__doc__); parser.add_argument("csv",nargs="?",type=Path,default=DEFAULT_CSV); args=parser.parse_args(); seed(args.csv)
if __name__=="__main__": main()
