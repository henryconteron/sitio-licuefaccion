# Cambios

Lo más reciente va primero. En negrita, lo que puede cambiar un resultado anterior.

## Sin publicar

- Ficha nueva, **Tu perforación**. Con los golpes SPT, los finos y el nivel del agua da el factor de seguridad de cada capa y el índice LPI. Método de Boulanger e Idriss (2014), comprobado con sus 254 casos de campo: marca 127 de 133 sitios que se licuaron y 30 de 118 que no. Es lo que permite hablar de un punto; el mapa sigue sirviendo para comparar zonas. Los cálculos anteriores no cambian.
- Contraste con un inventario de campo del sismo de Pedernales (Chunga et al., 2019): 55 desplazamientos laterales. El mapa los distingue poco del resto del terreno sacudido (0.60 de área bajo la curva; 0.53 el producto del USGS). Está al final de «Cómo se calcula» y se puede repetir con tus valores.
- El resultado de un sitio dice también entre qué probabilidades se mueven las celdas de al lado, y el informe avisa si un paso cambia la respuesta. Los cálculos no cambian.
- Segundo sismo de comparación: Balao, 2023 (Mw 6.8). En las celdas donde el USGS calcula, esta página da 451 km² licuados contra 392. Los cálculos no cambian. La comparación está al final de «Cómo se calcula».

## 2026-12-29

- La página abre sin conexión después de la primera visita y se puede instalar en el celular o en el computador.
- **El porcentaje de la zona se cuenta sobre las celdas donde el modelo se puede calcular.** Antes las laderas fuera del modelo contaban como si no pasaran el umbral. Con un sismo de prueba (Mw 7.5, 0.35 g), Guayaquil pasa de 56 a 59 % y Portoviejo de 6 a 7 %. La ficha dice cuántas celdas entran. Las probabilidades de cada sitio no cambian.
- Los resultados y el informe dicen qué valores son de partida, cuáles se pusieron y si la PGV es estimada.
- Una probabilidad pequeña se lee «menos de 0.5 %» y ya no «0 %». Un valor justo por debajo del umbral no se redondea hasta alcanzarlo.
- El sitio pasa a Escenario sísmico con sus coordenadas y su Vs30 completos.
- Un enlace de cálculo compartido no reemplaza tu sitio guardado y se conserva al moverte por la página o cambiar la dirección.
- Un `grid.xml` con etiquetas repetidas se rechaza. Los comentarios del archivo ya no se confunden con datos.
- El CSV incluye los supuestos y protege los textos que una hoja de cálculo leería como fórmula.

## 2026-12-25

- Inicio con seis fichas (el lugar, el suelo, el agua, la sacudida, ¿se licúa? y la zona), cada una con un dibujo que sale del cálculo. Las secciones completas siguen el mismo orden y color.
- Informe con lo que haya, incluso un solo dato, en PDF o texto. Dice qué valores quedaron de partida y que no reemplaza un estudio geotécnico.
- El lugar se puede elegir tocando un mapa del Ecuador dibujado con las capas de la herramienta. El mapa con fondo externo se carga solo al abrir La zona.
- La validación pasa al final de Cómo se calcula.
- Los cálculos no cambian. Los enlaces de zona y de cálculo completo, los datos guardados y las direcciones anteriores siguen abriendo.

## 2026-12-21

- Lectura estricta de ShakeMap, versiones 3.5 y 4. **Antes parte de la malla se guardaba en la celda vecina.**
- Enlace de cálculo reproducible, con huella de las capas.
- Leaflet incluido en el repositorio.
- Política de seguridad de contenido en la página y pruebas automáticas en cada cambio.
