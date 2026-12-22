# Precalcula capas para Ecuador continental a partir de teselas Terrarium (z9) y Natural Earth 10m.
import argparse, gzip, hashlib, heapq, json, math
from pathlib import Path
import numpy as np
from insumos import verificar
from PIL import Image, ImageDraw
from scipy import ndimage
p = argparse.ArgumentParser(description="Reconstruye la malla en un directorio nuevo.")
p.add_argument("insumos", type=Path)
p.add_argument("salida", type=Path)
args = p.parse_args()
verificar(args.insumos)
TD = args.insumos / "tiles"
NE = args.insumos / "ne"
args.salida.mkdir(parents=True, exist_ok=False)
Z=9; N=2**Z; TS=256
# ---------- mosaico
X0,X1,Y0,Y1=139,150,252,264
mos=np.zeros(((Y1-Y0+1)*TS,(X1-X0+1)*TS),np.float32)
for x in range(X0,X1+1):
  for y in range(Y0,Y1+1):
    a=np.asarray(Image.open(f"{TD}/{x}_{y}.png").convert("RGB")).astype(np.float64)
    mos[(y-Y0)*TS:(y-Y0+1)*TS,(x-X0)*TS:(x-X0+1)*TS]=a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
def px(lon,lat):
  r=np.radians(lat)
  X=(lon+180)/360*N*TS - X0*TS
  Y=(1-np.log(np.tan(r)+1/np.cos(r))/np.pi)/2*N*TS - Y0*TS
  return X-0.5,Y-0.5   # centros de píxel
# ---------- malla W 15"
D=1/240.0; LON0,LAT1=-82.0,2.4; NC,NR=1920,2016
lonc=LON0+(np.arange(NC)+0.5)*D; latc=LAT1-(np.arange(NR)+0.5)*D
el=np.zeros((NR,NC),np.float64)
offs=[-1/3,0,1/3]
for oy in offs:
  for ox in offs:
    LO,LA=np.meshgrid(lonc+ox*D,latc+oy*D)
    X,Y=px(LO,LA)
    el+=ndimage.map_coordinates(mos,[Y,X],order=1,mode='nearest')
el/=9
print("elev",el.min(),el.max())
# ---------- tierra (Natural Earth 10m land) y Ecuador
def raster(geoms,scale=4):
  img=Image.new("L",(NC*scale,NR*scale),0); d=ImageDraw.Draw(img)
  for g in geoms:
    polys=g["coordinates"] if g["type"]=="MultiPolygon" else [g["coordinates"]]
    for p in polys:
      for k,ring in enumerate(p):
        pts=[((x-LON0)/D*scale,(LAT1-y)/D*scale) for x,y in ring]
        if max(q[0] for q in pts)<0 or min(q[0] for q in pts)>NC*scale or max(q[1] for q in pts)<0 or min(q[1] for q in pts)>NR*scale: continue
        d.polygon(pts,fill=255 if k==0 else 0)
  a=np.asarray(img.resize((NC,NR),Image.BOX))
  return a>=128
land=raster([f["geometry"] for f in json.load(open(f"{NE}/ne_10m_land.geojson",encoding="utf-8"))["features"]])
ec=[f["geometry"] for f in json.load(open(f"{NE}/ne_10m_admin_0_countries.geojson",encoding="utf-8"))["features"] if f["properties"].get("ADM0_A3")=="ECU"]
ecu=raster(ec)
print("tierra",land.mean(),"ecuador",ecu.sum())
# ---------- Priority-Flood + epsilon (Barnes et al., 2014) y D8
fill=el.copy(); fill[~land]=-1e9
done=np.zeros((NR,NC),bool); h=[]
for r in range(NR):
  for c in range(NC):
    if not land[r,c]: continue
    edge = r==0 or c==0 or r==NR-1 or c==NC-1
    if not edge:
      nb=land[r-1:r+2,c-1:c+2]
      edge = not nb.all()
    if edge:
      heapq.heappush(h,(fill[r,c],r,c)); done[r,c]=True
nbrs=[(-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)]
order=[]
EPS=1e-4
while h:
  z,r,c=heapq.heappop(h); order.append(r*NC+c)
  for dr,dc in nbrs:
    rr,cc=r+dr,c+dc
    if 0<=rr<NR and 0<=cc<NC and land[rr,cc] and not done[rr,cc]:
      done[rr,cc]=True
      if fill[rr,cc]<=z+EPS: fill[rr,cc]=z+EPS
      heapq.heappush(h,(fill[rr,cc],rr,cc))
print("flood ok",len(order))
# receptor D8: en orden de inundación, cada celda drena hacia la celda que la inundó? Usamos la pendiente más fuerte en el DEM rellenado.
dy=463.3
coslat=np.cos(np.radians(latc))[:,None]*np.ones((1,NC))
best=np.full((NR,NC),-1,np.int64); bs=np.zeros((NR,NC))
P=np.pad(fill,1,constant_values=-1e9)
for dr,dc in nbrs:
  nb=P[1+dr:1+dr+NR,1+dc:1+dc+NC]
  dist=np.sqrt((dr*dy)**2+(dc*dy*coslat)**2)
  s=(fill-nb)/dist
  rr=np.clip(np.arange(NR)[:,None]+dr,0,NR-1); cc=np.clip(np.arange(NC)[None,:]+dc,0,NC-1)
  idx=rr*NC+cc
  m=s>bs
  bs[m]=s[m]; best[m]=idx[m]
best[~land]=-1
acc=np.ones(NR*NC); acc[~land.ravel()]=0
bf=best.ravel()
for i in reversed(order):
  j=bf[i]
  if j>=0: acc[j]+=acc[i]
acc=acc.reshape(NR,NC)
rio=(acc>=100)&land
print("rios",rio.sum(), "acc max",acc.max())
# ---------- distancias (km)
dxm=dy*math.cos(math.radians(-1.8))
dr_km=ndimage.distance_transform_edt(~rio,sampling=(dy,dxm))/1000
dc_km=ndimage.distance_transform_edt(land,sampling=(dy,dxm))/1000
# ---------- malla E 30" (Ecuador)
r0,c0=192,192; ER,EC=816,744
sub=lambda a: a[r0:r0+2*ER,c0:c0+2*EC]
e30=sub(el).reshape(ER,2,EC,2).mean(axis=(1,3))
land30=sub(land).reshape(ER,2,EC,2).mean(axis=(1,3))>=0.5
ecu30=sub(ecu).reshape(ER,2,EC,2).mean(axis=(1,3))>=0.5
lat30=1.6-(np.arange(ER)+0.5)/120
dy30=926.6; dx30=dy30*np.cos(np.radians(lat30))[:,None]
gy,gx=np.gradient(e30)
grad=np.sqrt((gx/dx30)**2+(gy/dy30)**2)
# distancias a centros de celda de 30": promedio del bloque 2x2
dr30=sub(dr_km).reshape(ER,2,EC,2).mean(axis=(1,3))
dc30=sub(dc_km).reshape(ER,2,EC,2).mean(axis=(1,3))
reg=np.where(~land30,0,np.where(ecu30,1,2)).astype(np.uint8)
k=np.clip(np.round((np.log10(np.maximum(grad,1e-5))+5)*253/5),0,253).astype(np.uint8); k[grad>=1]=254; k[~land30]=255
drq=np.clip(np.round(dr30*10),0,254).astype(np.uint8)
dcq=np.clip(np.round(dc30*10),0,65535).astype(np.uint16)
eq=np.clip(np.round(e30),-500,7000).astype(np.int16)
hdr={"lon0":-81.2,"lat1":1.6,"d":1/120,"nc":EC,"nr":ER,"pend":{"log10min":-5,"log10max":0,"pasos":253}}
if not np.isfinite(grad[reg!=0]).all() or np.any((reg!=0)&(k==255)):
    raise ValueError("Falta pendiente en tierra")
raw = b"".join(a.astype(a.dtype.newbyteorder('<')).tobytes() for a in (reg,k,drq,dcq,eq))
packed = gzip.compress(raw, compresslevel=9, mtime=0)
(args.salida/"capas.bin.gz").write_bytes(packed)
hdr.update(version="reconstruccion-20261219", fuentes="fuentes-h2.json",
           sha256=hashlib.sha256(raw).hexdigest(), gzip_sha256=hashlib.sha256(packed).hexdigest())
(args.salida/"capas.json").write_text(json.dumps(hdr,indent=2),encoding="utf-8")

# Diagnóstico de cuantización frente a los valores previos a la codificación.
ec = reg == 1
g = grad[ec]
dec = np.minimum(1,10**(k[ec].astype(float)*5/253-5))
cortes = [.0001,.0022,.0063,.018,.05,.10,.138]
umbral = math.tan(math.radians(5))
print("Clase distinta",np.count_nonzero(np.digitize(g,cortes)!=np.digitize(dec,cortes)))
print("Cambio de máscara",np.count_nonzero((g>umbral)!=(dec>umbral)))
print("Distancia máxima de redondeo (km)",np.max(abs(dr30[ec]-drq[ec]/10)),np.max(abs(dc30[ec]-dcq[ec]/10)))
print("SHA256 descomprimido",hdr["sha256"])
print("listo", grad[reg==1].mean(), np.median(grad[reg==1]))
