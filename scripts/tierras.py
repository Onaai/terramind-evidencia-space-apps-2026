"""Genera el recorte público de TerraMind Tierras. Python 3.10+, sin paquetes."""
import csv, io, json, sys, hashlib
from pathlib import Path
from urllib.request import urlopen
from collections import Counter

SOURCES = {
    "soja.csv": "https://datos.magyp.gob.ar/dataset/8ae4865f-d2f2-45a2-9343-7a4a12728a90/resource/ba694aa3-99d2-4d7d-9936-60f88e36ad9a/download/soja-serie-1941-2024.csv",
    "departamentos.geojson": "https://apis.datos.gob.ar/georef/api/v2.0/departamentos.geojson",
}
root = Path(__file__).resolve().parents[1]
raw = {key: (Path(sys.argv[1]) / key).read_bytes() if len(sys.argv)>1
       else urlopen(url, timeout=90).read() for key, url in SOURCES.items()}
geo = {f["properties"]["id"]: f for f in json.loads(raw["departamentos.geojson"])["features"]}
audit = Counter()
districts = {}
for row in csv.DictReader(io.StringIO(raw["soja.csv"].decode("utf-8-sig"))):
    year = int(row["anio"])
    if not 2015 <= year <= 2024:
        continue
    assert row["cultivo"] == "soja" and row["campania"] == f"{year}/{year+1}"
    audit["rows"] += 1
    key = row["departamento_id"]
    if key not in geo:
        audit["unmatched"] += 1
        continue
    f = geo[key]
    props = f["properties"]
    assert props["provincia"]["id"] == row["provincia_id"]
    if key not in districts:
        geom = f["geometry"]
        assert geom["type"] in ["Polygon","MultiPolygon"]
        polygons = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
        districts[key] = dict(name=row["departamento"], province=row["provincia"],
                              center=[round(props["centroide"][k],5) for k in ("lon","lat")],
                              polygons=polygons, records=[None]*10)
    entry = districts[key]
    planted, harvested, tons, kg = (int(row[k]) for k in (
        "superficie_sembrada_ha","superficie_cosechada_ha","produccion_tm","rendimiento_kgxha"))
    assert 0 <= harvested <= planted and min(tons,kg)>=0
    assert entry["records"][year-2015] is None
    entry["records"][year-2015] = [planted,harvested,tons,kg if harvested else None]
    audit["valid" if harvested else "noHarvest"] += 1
audit["complete"] = sum(all(r and r[3] is not None for r in d["records"]) for d in districts.values())
assert audit["rows"] == sum(audit[k] for k in ["unmatched","noHarvest","valid"])
report = dict(sources=SOURCES,sha256={k:hashlib.sha256(b).hexdigest() for k,b in raw.items()},
              audit=audit,districts=districts)
output = root/"out"/"tierras.json"
output.write_bytes(json.dumps(report,ensure_ascii=False,separators=(",",":")).encode())
print(len(districts),audit,output.stat().st_size,report["sha256"])
