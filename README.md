# Suelo y licuefacción

Herramienta web para estimar, en cualquier sitio de Ecuador continental, el Vs30 a partir de la pendiente del terreno y la probabilidad de licuefacción ante un sismo. La sacudida puede venir de tu [escenario sísmico](https://henryconteron.github.io/escenario-sismico/) o del ShakeMap del USGS de un sismo real.

Página: https://henryconteron.github.io/sitio-licuefaccion/

## Fichas e informe

El inicio tiene seis fichas: el lugar, el suelo, el agua, la sacudida, si se licúa y la zona. Cada una hace una pregunta y responde al momento, con un dibujo que sale del cálculo. Empieza con valores de partida; el informe dice cuáles no cambiaste. **Más detalle** abre la misma parte en las secciones completas, que siguen el mismo orden y colores, y **Menos detalle** regresa.

El informe se arma con lo que haya, incluso un solo dato, y sale en PDF o como texto. El nombre del estudio, el sitio, el autor y las notas se guardan en el navegador y no van en los enlaces.

## Qué hace

- **Vs30 desde la pendiente** con los rangos de Wald y Allen (2007) para regiones tectónicamente activas, sobre una malla de 30″ (≈ 0.93 km) de todo Ecuador continental, la misma resolución del artículo. Si tienes un Vs30 medido, lo usa en su lugar hasta que cambies las coordenadas.
- **Probabilidad de licuefacción** con el modelo geoespacial de Zhu, Baise y Thompson (2017), en sus versiones general y costera, y con una adaptación local del producto Ground Failure del USGS (Allstadt et al., 2022) con el umbral de PGA y el tope de lluvia de Rashidian y Baise (2020): probabilidad, extensión areal licuada y cuánto cambia el resultado con las entradas más inciertas.
- **Mapas** de Vs30, pendiente, distancia a ríos, probabilidad y área licuada, con el área total equivalente licuada de un sismo.
- **Conexión con el escenario sísmico**: un enlace abre el escenario con el sitio y su Vs30; la PGA y la PGV del escenario se copian de vuelta. Para sismos de interfase o intraplaca (sin PGV en el escenario) la PGV se puede estimar desde la PGA con Worden et al. (2012).
- **ShakeMap del USGS**: carga un grid.xml compatible por su código (por ejemplo `us20005j32`, Pedernales 2016) o desde un archivo.
- **Compartir y datos** permite desactivar el guardado del sitio, descargar un CSV y distinguir entre ubicación aproximada y cálculo completo.

### Tu perforación

Con golpes SPT por capa, porcentaje de finos y nivel del agua, la ficha da el factor de seguridad (Boulanger e Idriss, 2014) y el índice LPI (Iwasaki et al., 1978). `js/spt.js` tiene las ecuaciones y `tests/spt_casos.json` los 254 casos de campo con que se comprueba.

### Reproducción de un cálculo

El enlace de zona redondea a dos decimales, puede cambiar de celda y abre los parámetros de ejemplo. El cálculo completo requiere seleccionar la casilla de datos exactos antes de copiar. Incluye las coordenadas, mediciones, ajustes de distancias, parámetros de sacudida, origen de PGV, modelo, umbral, exclusión y versión de capas. Omite el nombre del sitio y la ruta del archivo. Usa un fragmento de URL que puede permanecer en el historial y es legible para quien reciba el enlace. Abrir un cálculo compartido desactiva el guardado para esa vista.

En HTTPS o localhost se verifica el SHA256 de la malla descomprimida. En ShakeMap se compara además la huella del texto XML decodificado y vuelto a codificar en UTF-8. Si el catálogo devuelve otra revisión o se usó un archivo, hay que proporcionar el XML original. Un cambio de formato del XML también puede cambiar la huella. El CSV incluye el nombre del sitio y del archivo, el origen de las entradas, los valores efectivos y la celda evaluada. Comprueba estos datos antes de distribuirlo.

### Variantes y alcance

La adaptación de Ground Failure permite cuatro configuraciones de topes. La opción predeterminada limita la lluvia a 1700 mm/año. El modo [GEM 3.24.0](https://github.com/gem/oq-engine/blob/v3.24.0/openquake/sep/liquefaction/liquefaction.py#L449-L465) limita la PGV a 150 cm/s y aplica 1700 mm efectivos por la llamada interna a Rashidian y Baise. El modo histórico conserva 2500 mm y 150 cm/s para las sesiones anteriores. También se pueden desactivar ambos topes. El corte de 3 cm/s se comprueba antes del factor de magnitud. El umbral local usa ≥, mientras que la clasificación binaria de GEM usa >. El contraste numérico se refiere a P y LSE en los casos probados y no acredita equivalencia con el producto oficial.

El mapa usa las capas regionales. El Vs30 medido y las distancias manuales solo se aplican a la tabla del punto. Sobre agua se puede aceptar o rechazar la sustitución por tierra en una ventana de tres filas y columnas por lado, hasta 3,93 km entre centros en la diagonal. La ficha muestra la distancia desde la coordenada solicitada al centro utilizado. La sacudida se consulta en el punto solicitado. Los valores de lluvia y nivel freático se aplican uniformemente.

### Lectura de ShakeMap y exclusiones

Se admite una malla regular de al menos dos filas y dos columnas, con extremos en los centros de los nodos. El paso se calcula como la diferencia entre extremos dividida por el número de intervalos. Las coordenadas se cotejan con una tolerancia de hasta 0,00011° y como máximo una décima de celda. El lector rechaza nodos repetidos, incompletos o desalineados.

Se requieren LON y LAT en `dd`, PGA en `%g`, `pctg` o `g`, PGV en `cm/s` o `cms` y magnitud del evento en el intervalo abierto (0, 10). SVEL es opcional y se expresa en `m/s` o `ms`. Los rótulos `pctg`, `cms` y `ms` son los de ShakeMap 3.5, con el que siguen publicados muchos sismos anteriores a 2017. El formulario manual usa PGA en g (35 %g = 0,35 g). Sus límites son controles de entrada. La admisión de un valor no garantiza que esté dentro del dominio de calibración.

Con la exclusión de pendientes activa, la adaptación local deja sin calcular P y LSE si la pendiente supera 5°. La tabla muestra guiones, el CSV conserva el motivo y el área total omite esa celda. Cuando sí se evalúa y un corte asigna P = 0, la ecuación de extensión conserva su valor en cero. La suma regional solo considera PGA ≥ 0,1 g.

**Cómo se calcula** tiene las ecuaciones, los coeficientes con su fuente, las referencias con DOI y los límites.

## Verificación

```
node tests/pruebas.js
node --test tests/hito1.js
node --test tests/hito2.js
node --test tests/shakemap35.js
```

El segundo comando ejecuta 19 pruebas sintéticas de lectura, exclusiones y área. Para añadir el control de todos los nodos de [Pedernales, Atlas v1](https://earthquake.usgs.gov/product/shakemap/us20005j32/atlas/1594162309877/download/grid.xml), guarda el archivo sin modificar y define la variable de entorno `GRID_PEDERNALES` con su ruta antes de ejecutarlo. La prueba verifica la suma SHA256 del XML.

El cuarto comando lee mallas con los rótulos de ShakeMap 3.5. El tercero comprueba los topes, las dos ecuaciones, la selección de costa, la proyección, la máscara y la integridad del binario.

El primer comando ejecuta 124 comprobaciones (Node 18 o más nuevo).

- Tabla de Wald y Allen (2007) cotejada con la tabla 2 de Allen y Wald (2007, USGS OFR 2007-1357), con sus bordes.
- Coeficientes de Zhu et al. (2017) cotejados con la tabla 3 y la ecuación 2 del artículo.
- Los 10 sitios de prueba de OpenQuake (GEM) para los modelos costero, general y USGS: probabilidad y extensión areal coinciden con diferencia máxima de 4 × 10⁻⁸.
- Cortes de los modelos (PGV < 3 cm/s, Vs30 > 620 m/s, PGA < 0.1 g, pendiente > 5°), topes de lluvia (1700 mm de Rashidian y Baise, 2020, o 1700 mm y 150 cm/s efectivos de GEM 3.24.0), monotonía, conversión PGA→PGV y lectura de las capas en lugares conocidos.

La validación, al final de Cómo se calcula, repite la comparación con OpenQuake en el navegador y, con el ShakeMap del sismo de Pedernales (2016), compara con los sitios donde se observó licuefacción (EEFIT, 2018), con el área total que estimó el USGS (2 534 km²) para varias combinaciones de lluvia y nivel freático, y con el Vs30 que usó el ShakeMap (con el punto medio y con la interpolación dentro de cada rango). También compara con el sismo de Balao de 2023: 451 km² aquí contra 392 del USGS en las mismas celdas.

El inventario de campo de Chunga et al. (2019) tiene 55 sitios con desplazamiento lateral en el sismo de Pedernales (188 deslizamientos sin contar repetidos). Área bajo la curva ROC del área licuada del modelo:

| Mapa | Frente a cualquier celda con PGA ≥ 0.1 g | Con la mejor de las 9 celdas de alrededor |
| --- | --- | --- |
| Esta página, adaptación del USGS | 0.60 (0.51–0.67) | 0.65 (0.55–0.72) |
| Esta página, modelo costero | 0.65 | 0.70 |
| Ground Failure del USGS, versión 1 | 0.53 | 0.56 |
| Solo la PGA | 0.85 | — |

Los intervalos (95 %) salen de remuestrear 27 grupos de sitios vecinos. El mapa sirve para sumar el área de una región y comparar zonas; para señalar el punto exacto es débil. `js/inventario.js` guarda los sitios y la cuenta, y el botón de la validación la repite en el navegador.

## Límites

- El mapa es una evaluación regional con celdas de 1 km: no reemplaza ensayos de campo (SPT, CPT, Vs medido) ni un estudio geotécnico.
- El Vs30 desde la pendiente es un indicador con mucha dispersión; falla en mesetas de roca, rellenos y valles estrechos.
- La lluvia media anual y el nivel freático son un valor que escribe el usuario, no capas, y pesan mucho: en Pedernales 2016 el área total licuada cambia más del doble entre combinaciones razonables.
- El modelo de Zhu et al. (2017) no se ajustó con sismos de Sudamérica.
- No incluye Galápagos.

## Capas

`data/capas.bin.gz` (≈ 1.9 MB) tiene cinco capas de 744 × 816 celdas (81.2° a 75.0° O, 5.2° S a 1.6° N): región, pendiente, distancia a río, distancia a la costa y elevación. El formato está en `data/capas.json`. Se generan con `scripts/precalc.py` (numpy, scipy y Pillow):

1. Relieve de las teselas Terrarium de AWS Terrain Tiles en zoom 9 (en tierra vienen de SRTM), remuestreado a 15″ y promediado a 30″.
2. Pendiente a 30″ con diferencias centradas.
3. Red de ríos al estilo de HydroSHEDS: Priority-Flood + ε (Barnes et al., 2014), direcciones D8 y ríos con 100 o más celdas de 15″ aguas arriba.
4. Costa y países de Natural Earth 1:10 millones; distancias con transformada de distancia euclidiana.

### Reconstrucción de las capas

La instantánea de diciembre de 2026 en [fuentes-h2.json](scripts/fuentes-h2.json) fija las 156 teselas y los dos GeoJSON con URL, tamaño y SHA256. Se probó con Python 3.13.14 en Windows y un entorno virtual nuevo. Desde la raíz del proyecto, en PowerShell y usando directorios de trabajo externos nuevos:

```powershell
python -m venv ../entorno-capas
../entorno-capas/Scripts/python -m pip install numpy==2.3.5 scipy==1.16.3 Pillow==12.0.0
../entorno-capas/Scripts/python -B scripts/insumos.py ../insumos --descargar
../entorno-capas/Scripts/python -B scripts/precalc.py ../insumos ../reconstruccion
../entorno-capas/Scripts/python -B scripts/contrastar.py ../reconstruccion
```

Sin la opción de descarga se comprueban los archivos ya disponibles. Si el servidor cambia una fuente se detiene la reconstrucción. La salida se crea en un directorio nuevo. El gzip se genera con nivel 9 y fecha interna cero. Los encabezados o el compresor pueden variar. El control compara metadatos geométricos y las cinco capas descomprimidas. La reconstrucción dio exactamente los mismos bytes, SHA256 `707b3aae1ec2479ce0d0b929cf45344217d2795ba37e8b7f9b072f33e520a9a8`.

De 290 173 celdas ecuatorianas, el redondeo logarítmico de la pendiente cambió de intervalo a 2000 y alteró la clasificación de 114 frente al umbral de 5° al comparar con el gradiente previo a la cuantización. Las dos distancias se redondean a décimas de km. No se modifica la malla distribuida. Estos recuentos describen sensibilidad al almacenamiento y no equivalen a errores verificados en campo.

## Archivos

```
index.html            página
js/modelos.js         Wald y Allen, Zhu et al., adaptación local, Worden
js/capas.js           lectura de las capas
js/shakemap.js        lectura del grid.xml del USGS
js/app.js             interfaz y mapa
js/fichas.js          preguntas, dibujos e informe
js/marco.js           inicio, fichas e informe: piezas comunes con mis otras herramientas
js/inventario.js      sitios de campo de 2016 (Chunga et al., 2019, CC BY 4.0) y su comparación
js/validacion.js      validación, dentro de Cómo se calcula
js/metodologia.js     metodología
data/                 capas precalculadas
scripts/precalc.py    cómo se generan las capas
vendor/katex/         KaTeX para las ecuaciones (MIT)
tests/pruebas.js      pruebas
vendor/letras/        Fredoka y Nunito Sans (SIL OFL 1.1)
```

## Datos y licencias

- Código bajo licencia [MIT](LICENSE).
- Los sitios de `js/inventario.js` son de [Chunga et al. (2019)](https://doi.org/10.3390/geosciences9090371), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Se pasaron de UTM a grados y se quitaron cuatro registros repetidos.
- Relieve: AWS Terrain Tiles (Tilezen), en tierra derivado de SRTM (NASA y USGS), de uso libre con atribución.
- Costa y países: Natural Earth, dominio público.
- ShakeMap del USGS se descarga para el evento elegido o se lee del archivo local.
- Insumos de [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) según [atribuciones de Tilezen](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) y [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/).
- Leaflet 1.9.4 (BSD-2) va incluido en `vendor/leaflet`. El navegador solicita teselas según la zona visible a [OpenStreetMap](https://www.openstreetmap.org/copyright), [OpenTopoMap](https://opentopomap.org/about) ([CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)) o [Esri](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer). La opción sin fondo evita nuevas peticiones de base una vez seleccionada. OpenStreetMap se carga inicialmente. La consulta de eventos transmite el código al USGS y el enlace de escenario incluye nombre, coordenadas y Vs30. La ubicación del GPS solo se solicita con el botón correspondiente. Desactivar el guardado borra la configuración local y mantiene la preferencia. El reinicio no borra el historial del navegador.
- Las letras Fredoka y Nunito Sans van en `vendor/letras/` con su licencia SIL OFL 1.1.

## Sin conexión

Abre [la página](https://henryconteron.github.io/sitio-licuefaccion/) una vez con internet. Después abre también sin conexión, y el navegador ofrece instalarla («Agregar a pantalla de inicio» en el celular). El fondo del mapa y los ShakeMap del USGS sí necesitan internet.

`sw.js` guarda la copia. La lista de archivos y la versión las escribe `node tests/version.cjs --poner`: córrelo después de cambiar cualquier archivo de la página. `node tests/sinconexion.cjs` comprueba que la copia está completa, que no mezcla versiones y que no toca las de otras páginas del mismo dominio.

## Citar y cambios

Los datos para citar están en [CITATION.cff](CITATION.cff) (GitHub los muestra en «Cite this repository») y los cambios, en [CHANGELOG.md](CHANGELOG.md). Cada cambio corre las pruebas de cálculo y `node tests/pagina.mjs`, que abre la página en Chrome y recorre pestañas, fichas e informe. Los `.js` y `.css` se piden con `?v=` y una huella de su contenido: después de cambiarlos, `node tests/version.cjs --poner` (necesita Node 22, sin instalar nada más).

Para avisar de un error o proponer un cambio, mira [CONTRIBUTING.md](CONTRIBUTING.md).
