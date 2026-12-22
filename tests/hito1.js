"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const SH = require("../js/shakemap");
const M = require("../js/modelos");

const xml = '<shakemap_grid event_id="test" shakemap_version="2"><event event_id="test" magnitude="7"/>' +
  '<grid_specification lon_min="0" lat_min="0" lon_max="1" lat_max="1" nominal_lon_spacing="1" nominal_lat_spacing="1" nlon="2" nlat="2"/>' +
  ["LAT", "PGV", "PGA", "LON", "SVEL"].map((name,i) =>
    '<grid_field index="'+(i+1)+'" name="'+name+'" units="'+["dd","cm/s","%g","dd","m/s"][i]+'"/>').join("") +
  "<grid_data>\n1 10 20 0 200\n0 40 50 1 500\n0 30 40 0 400\n1 20 30 1 300\n</grid_data></shakemap_grid>";

test("columnas y filas permutadas, centro, esquina y exterior", () => {
  const g = SH.leer(xml);
  assert.ok(Math.abs(SH.valor(g,"pga",.5,.5)-.35)<1e-7);
  assert.equal(SH.valor(g,"pgv",.5,.5),25);
  assert.equal(SH.valor(g,"svel",1,0),500);
  assert.equal(SH.valor(g,"pgv",1.0001,0),null);
});
test("PGA en g explícita", () => {
  const g = SH.leer(xml.replace("%g","g").replace("10 20","10 0.35")
    .replace("40 50","40 0.5").replace("30 40","30 0.4").replace("20 30","20 0.3"));
  assert.ok(Math.abs(SH.valor(g,"pga",0,1)-.35)<1e-7);
});
for (const [nombre,antes,despues] of [
  ["unidad PGV","cm/s","m/s"],["unidad PGA","%g","gal"],["SVEL","m/s\"/><grid_data>","km/s\"/><grid_data>"],
  ["Mw ausente",' magnitude="7"',''],["Mw inválida",'magnitude="7"','magnitude="NaN"'],
  ["duplicado","30 1 300","30 0 300"],["fuera","30 1 300","30 2 300"],
  ["desalineado","30 1 300","30 0.9 300"],["truncado","1 20 30 1 300",""],
  ["extra","</grid_data>","0 10 20 1 200</grid_data>"],["no finito","10 20","NaN 20"],
  ["centinela","10 20","10 -9999"],["columna duplicada",'index="4"','index="2"'],
  ["dimensión",'nlon="2"','nlon="1"'],["eje ausente",'lon_min="0"','']
]) test("rechaza "+nombre, () => assert.throws(()=>SH.leer(xml.replace(antes,despues))));

const sitio={pgv:25,pga:.2,mw:6,vs30:260,precip:1100,dw:1.2,wtd:4};
test("máscara independiente de los cortes, umbral inclusivo y opción desactivada",()=>{
  for (const pendiente of [4.999,5]) assert.ok(M.usgs({...sitio,pendiente}).P>0);
  for (const pgv of [1,25]) {
    const r=M.usgs({...sitio,pendiente:5.001,pgv});
    assert.equal(r.P,null);
    assert.equal(r.LSE,null);
    assert.equal(r.corte,"pendiente");
  }
  assert.ok(M.usgs({...sitio,pendiente:6},{pendiente:false}).P>0);
});
test("área de cuatro celdas de 1 km², con exclusión, PGA baja y cero evaluable",()=>{
  const total=[{}, {pendiente:6}, {pga:.09}, {pgv:1}].reduce((sum,datos)=>{
    const s={...sitio,pendiente:1,...datos};
    return sum+M.aporteArea(M.usgs(s),s.pga,1);
  },0);
  const X=8.801+.334*Math.log(12.5)-1.918*Math.log(260)+.0005408*1100-.2054*1.2-.0333*4;
  const P=Math.exp(X)/(1+Math.exp(X));
  assert.ok(Math.abs(total-(49.15/(1+42.4*Math.exp(-9.165*P))**2+49.15/43.4**2)/100)<1e-12);
});

if (process.env.GRID_PEDERNALES) test("Atlas v1, nodos y centros según orden original",()=>{
  const raw=require("node:fs").readFileSync(process.env.GRID_PEDERNALES,"utf8");
  assert.equal(require("node:crypto").createHash("sha256").update(raw).digest("hex"),
    "19f99029287e66a47b2a66bf82df6e8268cdc72c8dd28a459c9a6d3c9150f2e7");
  const g=SH.leer(raw);
  const lineas=raw.split("<grid_data>")[1].split("</grid_data>")[0].trim().split("\n");
  assert.equal(lineas.length,310596);
  let max=0;
  lineas.forEach((linea,i)=>{
    const a=linea.trim().split(/\s+/).map(Number);
    for (const [campo,v] of [["pga",a[3]/100],["pgv",a[4]],["svel",a[8]]]) {
      max=Math.max(max,Math.abs(g[campo][i]-v)/Math.max(1,v));
    }
  });
  assert.ok(max<1e-7,"error máximo "+max);
  for (const [c,r] of [[0,0],[541,570],[307,298]]) {
    const i=543*r+c;
    const mean=[i,i+1,i+543,i+544].reduce((s,j)=>s+Number(lineas[j].trim().split(/\s+/)[3])/400,0);
    const valor=SH.valor(g,"pga",-84.5833+(c+.5)*9.0333/542,4.8333-(r+.5)*9.5166/571);
    assert.ok(Math.abs(valor-mean)<1e-7);
  }
  assert.ok(SH.valor(g,"pga",g.lonMax,g.latMin)>0);
});
