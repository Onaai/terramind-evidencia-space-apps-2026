# TerraMind Global · Inteligencia ambiental

[Explorar el caso de estudio](https://terramind-global.vercel.app/proyecto) · [Abrir la aplicación](https://terramind-global.vercel.app/) · [Hoja de ruta](https://terramind-global.vercel.app/ruta) · [Tareas en GitHub](ROADMAP.md)

**¿Qué parte de una señal satelital podemos interpretar con confianza?** TerraMind permite seleccionar un área del mundo, comparar clima y verdor con su referencia estacional y examinar el origen de cada valor. Proyecto de Emi y Tomi, desarrollado con asistencia de IA. Sin afiliación institucional con NASA.

## Resultado reproducible

En el rectángulo de 112,06 km² del Gran Chaco, el compuesto iniciado el 3 de diciembre de 2022 registró un NDVI de 0,356 frente a una referencia de 0,563. La anomalía de −0,206, calculada antes del redondeo, fue la menor de las 205 comparables. Hubo 253 fechas recuperadas y 210 con suficiente superficie válida. La variación de los píxeles incluidos impide afirmar una tendencia significativa o atribuir causas.

## Arquitectura y decisiones

| Componente | Responsabilidad |
| --- | --- |
| [Interfaz](out/global-app.js) | JavaScript modular, Leaflet y gráficos SVG. Permite copiar la selección, el indicador, las fechas y la vista. |
| [Trabajo MODIS](out/modis-jobs.js) | Divide el rectángulo en bloques. Reintenta, pausa y recupera progreso con IndexedDB. |
| [Funciones de Vercel](api) | Consultan NASA POWER y ORNL DAAC. Reducen las respuestas de MODIS a sumas ponderadas y comprobantes. |
| [Análisis zonal](out/global-area.js) | Recorta píxeles, combina superficies, filtra calidad y calcula anomalías. |
| [Caso interactivo](out/case-study.js) | Reutiliza el motor científico y un archivo verificado para evitar depender de un proveedor en vivo durante la demo. |

**Límite operativo.** En la última prueba la consulta en vivo de MODIS devolvió HTTP 502 en Vercel y la conexión directa con ORNL agotó su tiempo de espera. El calendario del Chaco funciona de forma independiente. El histórico completo para áreas grandes sigue pendiente de validación. Ver [pruebas del motor](VALIDATION-V4.md).

## Reproducir el caso


[Abrir el caso MODIS del Gran Chaco](https://terramind-global.vercel.app/?lat=-25&lon=-63&south=-25.05&north=-24.95&west=-63.05&east=-62.95&caso=chaco#results)

El caso incluye los 253 compuestos reales de 2015 a 2025 para 112,06 km², archivados el 26 de noviembre de 2026 en `out/chaco-modis-v4.json`. Conserva los agregados y comprobantes SHA-256 de las respuestas de ORNL, no las imágenes originales. El filtro estricto de NDVI acepta 210 fechas. La app vuelve a calcular los indicadores al cambiar el período, la variable o la calidad. El archivo se usa únicamente para ese rectángulo exacto.

El resto de las zonas requiere conexión con ORNL DAAC. Si se agotan los reintentos de dos bloques seguidos, se detienen las nuevas descargas del trabajo y se aprovechan los bloques ya guardados. Al reintentar, mantené la misma selección y el mismo navegador. No se reemplazan faltantes por valores del Chaco. Las consultas de clima utilizan NASA POWER de manera independiente.

Web: https://terramind-global.vercel.app
Código: https://github.com/Onaai/terramind-evidencia-space-apps-2026

## Usar

Buscá un lugar o delimitá un rectángulo. Elegí **Analizar zona seleccionada** y el indicador. Clima y vegetación se agregan por superficie; nunca se sustituye el rectángulo por su centro.

- **Lite:** gráficos, tendencias y límites esenciales. QA estricto.
- **Pro:** filtros de sensibilidad, cobertura por fecha, tabla científica y expediente JSON con procedencia.
- Ambos modos usan el mismo motor científico y están disponibles sin cuenta ni pago.
- Modo oscuro/claro y nivel de detalle se conservan en el navegador. Las animaciones respetan la preferencia de movimiento reducido.

## Histórico MODIS recuperable

Se consultan las 253 fechas nominales MOD13Q1 de 2015–2025. El servidor procesa una fecha y un bloque espacial por petición: descarga NASA, aplica QA a cada píxel, integra la intersección con la zona y devuelve acumuladores y procedencia compacta. Así no se envían grandes archivos crudos duplicados al navegador ni se concentran diez fechas en una función.

Hasta **5.000 km² y 32 bloques**, según forma y proyección, a resolución MODIS original de 250 m nominales. Cada bloque tiene un recorte proyectado de hasta 12 km por lado. Límites: latitudes ±80°, sin cruce del antimeridiano en vegetación. El clima admite hasta 400 celdas MERRA‑2.

Máximo dos peticiones simultáneas, hasta tres intentos por bloque con espera creciente, tiempo máximo por petición y guardado en IndexedDB durante 30 días. Pausar, recargar o cerrar el navegador conserva los bloques recibidos cuando el almacenamiento está disponible. Cerrar el navegador pausa el trabajo: no hay un proceso en segundo plano que continúe con la página cerrada. **Retomar última zona** restaura la selección; consultá MODIS para continuar.

Los acumuladores se combinan antes de aplicar el umbral espacial del 95%. Los bordes compartidos no duplican superficie: cada bloque pondera sólo su intersección. La cifra de intersecciones píxel/bloque puede contar un mismo píxel de borde en dos bloques. Un fallo no se reemplaza por una muestra o simulación; las fechas sin todos los bloques quedan pendientes y se pueden reintentar sin perder el resto.

El expediente MODIS contiene URL reproducible, fecha de recuperación, SHA-256 del texto crudo NASA, metadatos de grilla/bandas y resúmenes. **No contiene los archivos crudos MODIS**: se descargan desde las URLs originales. El clima conserva sus respuestas originales. Completar 253 fechas no significa que todas pasen QA ni que exista una tendencia significativa.

## Ejecutar y verificar

Node.js 22 o posterior, con Internet. Sin dependencias de instalación.

```sh
npm start
npm test
npm run check
```

Abrir http://127.0.0.1:4180. No abrir el HTML como archivo: las consultas requieren las funciones `api/`.

Prueba real completa (no forma parte de los tests unitarios):

```sh
npm run test:modis-live
```

Recupera el histórico sobre 112 km², conserva bloques locales para reanudar y genera `VALIDATION-MODIS-V4.json`. Puede tardar varios minutos; NASA puede responder con fallos temporales. No se marca completa si falta una fecha.

## Desplegar

Vercel, framework Other, sin build ni instalación, salida `out`; funciones Node `api/earth.js`, `api/modis.js` y `api/places.js`. `vercel.json` limita las peticiones a 60 segundos. La caché CDN de los bloques MODIS dura 30 días; la fecha original de recuperación permanece en el comprobante. No publicar sólo `out/` en un hosting estático.

## Fuentes y alcance

NASA POWER/MERRA‑2 es reanálisis, no GPM IMERG. MODIS: MOD13Q1 / ORNL DAAC; colección no confirmada individualmente contra CMR. QA espacial ≥95% y cobertura temporal nominal ≥80% para resúmenes anuales de vegetación. Si varía la superficie válida, el p-valor zonal de vegetación se suspende. No se atribuyen causas ni se predicen incendios.

Metodología completa: `/global-methodology.html`. Piloto Chaco e IMERG archivado: `/pilot.html`. Sin SMAP, alertas operativas ni polígonos libres. Open-Meteo/GeoNames y OpenStreetMap sirven para orientación; revisar sus licencias y planes antes de un uso comercial.

Versión posterior al prototipo del evento; no se presenta como trabajo hecho durante la competencia. Emi + Tomi. Código y textos asistidos por IA; sin aval institucional NASA.
