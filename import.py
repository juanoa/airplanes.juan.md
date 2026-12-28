"""Generate a local flight index from a Flighty CSV, omitting private fields."""
import csv, json, sys
from datetime import date
from pathlib import Path
today = date.today().isoformat()
with open(sys.argv[1], encoding='utf-8-sig', newline='') as source:
    flights = []
    for row in csv.DictReader(source):
        if row['Canceled'].lower() == 'true' or row['Date'] > today:
            continue
        flights.append(dict(date=row['Date'], airline=row['Airline'], number=row['Flight'],
            origin=row['From'], dest=row['Diverted To'] or row['To'], aircraft=row['Aircraft Type Name'],
            tail=row['Tail Number'], gate=row['Dep Gate'], takeoff=row['Take off (Actual)'][11:16],
            landing=row['Landing (Actual)'][11:16]))
Path('flights.json').write_text(json.dumps(flights, indent=2)+'\n')
print(len(flights))
