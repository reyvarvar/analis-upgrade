"""Convert a single Football-Data.co.uk league CSV to backtest JSON."""
import csv
import json
import sys
from datetime import datetime
from pathlib import Path

prices = dict(home="B365CH", draw="B365CD", away="B365CA",
              over25="B365C>2.5", under25="B365C<2.5")
rows = []
with Path(sys.argv[1]).open(encoding="utf-8-sig", newline="") as stream:
    for match in csv.DictReader(stream):
        if not match["FTHG"] or not match["FTAG"]:
            continue
        date = match["Date"]
        day = datetime.strptime(date, "%d/%m/%Y" if len(date) > 8 else "%d/%m/%y").date()
        odds = {key: float(match[field]) for key, field in prices.items() if match.get(field)}
        cards = {key: int(match[key]) for key in ("HR", "AR", "HST", "AST") if match.get(key)}
        rows.append([day.isoformat(), match["HomeTeam"], match["AwayTeam"],
                     int(match["FTHG"]), int(match["FTAG"]), odds, cards])
with Path(sys.argv[2]).open("x", encoding="utf-8") as output:
    json.dump(rows, output)
