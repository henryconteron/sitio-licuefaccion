"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), z = require("node:zlib");
const M = require("../js/modelos"), C = require("../js/capas");
const meta = require("../data/capas.json");
const buf = z.gunzipSync(fs.readFileSync(require.resolve("../data/capas.bin.gz")));
const K = C.crear(meta, Uint8Array.from(buf).buffer);
const s = {pgv:25, pga:.2, mw:7, vs30:260, precip:1100, dw:1.2, wtd:4, dr:1.2, dc:9, pendiente:1};
function cerca(x,y) { assert.ok(Math.abs(x-y)<1e-10, x+" frente a "+y); }

test("Zhu, caso independiente general y costero",()=>{
  cerca(M.zhuGeneral(s).P,.3602952649337601);
  cerca(M.zhuGeneral(s).LSE,7.496437372821069);
  cerca(M.zhuCostero(s).P,.3395812546664206);
  cerca(M.zhuCostero(s).LSE,8.019288499150807);
});
for (const precip of [1699,1700,1701,2499,2500,2501]) {
  test("límites de lluvia y velocidad a "+precip+" mm",()=>{
    for(const pgv of [149,150,151]) {
      for (const [modo,lluvia,velocidad] of [["oq",1700,150],["rb20",1700,Infinity],["local2500",2500,150],["no",Infinity,Infinity]]) {
        const r=M.usgs({...s,precip,pgv},M.opcionesTopes(modo));
        const lluviaUsada=Math.min(precip,lluvia), v=Math.min(velocidad,pgv);
        assert.equal(r.precipUsada,lluviaUsada);
        assert.equal(r.pgvUsada,v);
        const X=8.801+.334*Math.log(v/(1+Math.exp(-2)))-1.918*Math.log(260)+.0005408*lluviaUsada-.2054*1.2-.0333*4;
        cerca(r.P, Math.exp(X)/(1+Math.exp(X)));
      }
    }
  });
}
test("corte PGV anterior al escalado",()=>{
  const r=M.usgs({...s,mw:6,pgv:4},M.opcionesTopes("oq"));
  cerca(r.P,.19502613905792218);
  cerca(r.pgvUsada*r.factor,2);
});
test("desplazamiento costero explícito y optativo",()=>{
  const c=K.puntoTierra(-80.5125,-.645833333);
  assert.ok(c.sustituida && c.distanciaKm>3.9 && c.distanciaKm<4);
  assert.equal(K.puntoTierra(-80.5125,-.645833333,false),null);
  assert.equal(K.puntoTierra(-80.455,-1.055,false).sustituida,false);
});
test("pendiente ausente en tierra y binario truncado",()=>{
  const datos=Uint8Array.from(buf);
  datos[meta.nc*meta.nr+K.indice(-80.455,-1.055)]=255;
  assert.throws(()=>C.crear(meta,datos.buffer),/pendiente/i);
  assert.throws(()=>C.crear(meta,buf.buffer.slice(0,buf.length-1)));
  assert.throws(()=>M.vs30Pendiente(NaN));
});
test("índices Mercator en el norte, centro y sur",()=>{
  for(const zoom of [7,11,16,19]) for(const r of [1,408,814]) {
    const d=meta.d, lon=meta.lon0+310.5*d,lat=meta.lat1-(r+.5)*d;
    const mundo=256*2**zoom;
    const x=(lon+180)/360*mundo;
    const y=(.5-Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))/(2*Math.PI))*mundo;
    assert.equal(K.indiceMercator(x,y,mundo),r*meta.nc+310);
    if(zoom>=11) {
      const norte=lat+d/2;
      const borde=(.5-Math.asinh(Math.tan(norte*Math.PI/180))/(2*Math.PI))*mundo;
      assert.equal(K.indiceMercator(x,borde+.5,mundo),r*meta.nc+310);
      assert.equal(K.indiceMercator(x,borde-.5,mundo),(r-1)*meta.nc+310);
    }
  }
});

test("la versión de capas detecta un byte de elevación cambiado", async()=>{
  const bytes=Uint8Array.from(buf);
  const huella=require("node:crypto").createHash("sha256").update(bytes).digest("hex");
  const crypto=require("node:crypto").webcrypto;
  await C.comprobarHuella(bytes.buffer,huella,crypto.subtle);
  bytes[bytes.length-1]^=1;
  await assert.rejects(C.comprobarHuella(bytes.buffer,huella,crypto.subtle),/huella/i);
});
