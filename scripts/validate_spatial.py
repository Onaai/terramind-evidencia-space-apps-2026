"""Cross-check the production JavaScript engine on the same unscaled four-band windows."""
import gzip
import json
import sys
import subprocess
from datetime import date, timedelta
from pathlib import Path
import numpy as np
import shapely as shp

R = 6371007.181
ROOT = Path(__file__).resolve().parent
folder = Path(sys.argv[1] if len(sys.argv)>1 else ".validation/grande").resolve()
js = json.loads(subprocess.check_output(["node", str(ROOT/"compare-windows.mjs"), str(folder)]))
assert len(js) == 253
tolerance = 0.00001

def geometry(p, bounds):
    # Approximate each sinusoidal meridian with 2048 straight segments.
    y = np.linspace(*[R*np.deg2rad(bounds[k]) for k in ("south","north")],2049)
    left, right = [R*np.deg2rad(bounds[k])*np.cos(y/R) for k in ("west","east")]
    poly = shp.Polygon(np.column_stack((np.r_[left,right[::-1]],np.r_[y,y[::-1]])))
    size = p["cellsize"]
    x = p["xllcorner"]+np.arange(p["ncols"])*size
    y = p["yllcorner"]+np.arange(p["nrows"])[::-1]*size
    cells = shp.box(x,y[:,None],x+size,y[:,None]+size)
    shp.prepare(poly)
    inside = shp.contains(poly,cells)
    edge = shp.intersects(poly,cells) & ~inside
    weights = inside.astype(float)*size**2
    weights[edge] = shp.area(shp.intersection(poly,cells[edge]))
    return weights.flatten()/1e6,poly.area/1e6

def metrics(raw,weights,total,strict):
    qa,rel = raw["VI_Quality"],raw["pixel_reliability"]
    valid = (qa>=0)&(qa<=65535)&(rel>=0)&(rel<=int(not strict))
    valid &= (qa%4<=int(not strict)) & np.isin((qa//4)%16,[0,1,2] if strict else [0,1,2,4,8])
    valid &= ((qa//64)%4!=3)&((qa&0xc500)==0)
    for var in ("NDVI","EVI"):
        v = raw[var]
        w = np.where(valid&(v>=-2000)&(v<=10000),weights,0)
        fraction = min(1,float(w.sum()/total))
        avg = float((v*w).sum()/w.sum()/10000) if fraction>=0.95 else None
        yield ("strict-" if strict else "relaxed-")+var.lower(),fraction,avg

checks = []
for box in js[0]:
    checks.append(dict(bounds=box["area"],maxCoverageDelta=0,maxValueDelta=0,acceptedValues=0,compared=0))
for n, batch in enumerate(js):
    year,slot = 2015+n//23,n%23
    code = f"A{year}{1+16*slot:03d}"
    with gzip.open(folder/(code+".json.gz"),"rt",encoding="utf8") as stream:
        saved=json.load(stream)
    p = saved["payload"]
    grid = [p[k] for k in ("cellsize","xllcorner","yllcorner","ncols","nrows")]
    if n==0:
        first = grid
        geometry_cache = [geometry(p,c["bounds"]) for c in checks]
    assert grid == first
    assert all(b["modis_date"]==code for b in p["subset"])
    raw = {b["band"].split("days_")[1]:np.asarray(b["data"],dtype=np.int64) for b in p["subset"]}
    assert batch[0]["row"]==saved["result"]["row"]
    for check,box,(weights,area) in zip(checks,batch,geometry_cache):
        row=box["row"]
        assert box["area"]==check["bounds"]
        assert row["date"]==(date(year,1,1)+timedelta(days=16*slot)).isoformat()
        check["km2"]=area
        check["relativeAreaDelta"]=max(abs(area-row["areaKm2"]),abs(area-weights.sum()))/area
        assert check["relativeAreaDelta"] < 1e-7
        for strict in (True,False):
            for k,fraction,value in metrics(raw,weights,area,strict):
                ref=row["aggregates"][k]
                check["compared"]+=1
                check["maxCoverageDelta"]=max(check["maxCoverageDelta"],abs(fraction-ref["coverage"]))
                assert (value is None)==(ref["value"] is None), (code,k)
                if value is not None:
                    check["acceptedValues"]+=1
                    check["maxValueDelta"]=max(check["maxValueDelta"],abs(value-ref["value"]))
        assert max(check["maxCoverageDelta"],check["maxValueDelta"])<tolerance
report = {"engine":"Python Shapely "+shp.__version__+" / NumPy "+np.__version__,"dates":len(js),
          "absoluteTolerance":tolerance,"maxRelativeAreaTolerance":1e-7,"checks":checks}
(folder/"python-validation.json").write_text(json.dumps(report,indent=2),encoding="utf8")
print(json.dumps(report))
