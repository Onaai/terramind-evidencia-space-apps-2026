# TerraMind 8 · Mercado rural argentino

[Explorar campos](https://terramind-global.vercel.app/invertir) · [English](https://terramind-global.vercel.app/en) · [Piloto](https://terramind-global.vercel.app/invertir#study) · [Fuentes y operación](MERCADO.md)

Nueva vista de compra con catálogo verificado por ficha, catastro, simulador, solicitudes y cotizaciones por caso. La vista de Córdoba conserva el archivo histórico. El correo transaccional y los pagos requieren proveedores configurados.

**Autor y desarrollador único · Emi**

TerraMind es un proyecto individual. [Asistencia de IA](AI-DISCLOSURE.md) · [Fuentes externas](SOURCES.md)

[Explorar Córdoba](https://terramind-global.vercel.app/campos) · [Datos, límites y reproducción](CAMPOS.md)

Preselección de campos con 1.015 ofertas históricas OMI, catastro rural, productividad de suelo, escenarios fluviales y cartera privada. Empezá por [la ficha 148222](https://terramind-global.vercel.app/campos?oferta=148222). El simulador carga el precio pedido y la superficie publicada. Los alquileres y costos siguen siendo supuestos del usuario.

## Tierras y evidencia global

[Comparar tierras en Argentina](https://terramind-global.vercel.app/tierras) · [Método y reproducción](TIERRAS.md)

Revisá dos ofertas para arrendar un campo. Contrastá diez campañas de soja en 296 partidos y departamentos, simulá alquileres con tus propios datos y prepará un informe para la visita. El módulo usa estimaciones oficiales argentinas y distingue los supuestos económicos de los datos históricos. No estima el valor de mercado de un lote.

## Explorador global

[Ver la evidencia del piloto](https://terramind-global.vercel.app/evidencia) · [Explorador](https://terramind-global.vercel.app/) · [Casos de estudio](https://terramind-global.vercel.app/proyecto) · [Validación reproducible](VALIDATION-V5.md) · [Hoja de ruta](ROADMAP.md) · [Pruebas automáticas](https://github.com/Onaai/terramind-evidencia-space-apps-2026/actions)

**¿Qué parte de una señal satelital podemos interpretar con confianza?** TerraMind permite seleccionar un área, comparar clima y verdor con su referencia estacional y revisar la procedencia de cada valor. Emi creó y desarrolló TerraMind de forma individual, con asistencia de IA. Sin afiliación institucional con NASA.

## Qué procesamos y qué se descartó

En el piloto puntual de 25° S y 63° O se procesaron **4.018 registros diarios UTC de precipitación GPM IMERG** de 2015 a 2025. Los 132 meses tienen todos sus días. Para el píxel MODIS de esa coordenada se recibieron **253 compuestos**. El filtro estricto aceptó **238** para NDVI y excluyó **15**. Esos 238 intervalos representan 3.781 días nominales de 4.018, una cobertura del 94,1 %. El filtro ampliado acepta 244 y excluye 9. El informe recalcula los resultados y permite bajar cada decisión en CSV.

El análisis zonal impone además un 95 % de superficie válida por fecha. El núcleo del Chaco conserva 210 fechas y la zona amplia conserva 199. [Prueba de superficie constante](FOOTPRINT.md) · [Datos diarios](DATA_PRECIPITATION.md) · [Pruebas del piloto](VALIDATION-EVIDENCIA.md).

## In English

TerraMind is a reproducible environmental data explorer. The [pilot audit](https://terramind-global.vercel.app/evidencia) examines 4,018 daily IMERG precipitation records and 253 MODIS composites at one location in Argentina. Strict quality controls retained 238 vegetation observations. The application exposes rejected dates and compares changing versus fixed spatial coverage before interpreting regional trends. GitHub Actions tests the calculations and browser flows on mobile and desktop.

## Tres recorridos

- [Gran Chaco, núcleo](https://terramind-global.vercel.app/proyecto?zona=chaco) · 112,06 km² con datos MODIS de ORNL. El mínimo de NDVI frente a su referencia estacional fue de −0,206.
- [Gran Chaco, zona amplia](https://terramind-global.vercel.app/proyecto?zona=grande) · 1.008,53 km². Las 253 fechas se recuperaron y 199 alcanzaron el umbral de calidad. El mínimo de −0,178 se inició el mismo día que el del núcleo. Estas dos áreas se superponen.
- [Brasilia](https://terramind-global.vercel.app/proyecto?zona=brasilia) · 119,06 km². Compará los mínimos de los dos índices en mayo y junio de 2022. Hay 111 anomalías comparables por indicador.

Los casos se pueden explorar sin depender de servicios externos de datos. El calendario conserva huecos y el modo Pro permite revisar filtros, cobertura, tabla e identificadores del producto. Ambos modos usan el mismo motor. El explorador permite copiar un enlace con los filtros y descargar CSV o el expediente JSON.

## Arquitectura

| Componente | Responsabilidad |
| --- | --- |
| [Interfaz](out/global-app.js) | JavaScript modular, Leaflet, gráficos SVG, filtros y exportación. |
| [Procesamiento](out/modis-jobs.js) | Dos descargas simultáneas, reintentos y recuperación en IndexedDB por 30 días. |
| [Lector de datos](lib/modis-cog.js) | Localiza gránulos Terra MOD13Q1.061 con NASA CMR. Lee cuatro bandas GeoTIFF por ventanas desde INPE o Microsoft Planetary Computer. |
| [Análisis zonal](out/global-area.js) | Recorta píxeles en proyección sinusoidal, pondera por superficie, filtra calidad y calcula anomalías. |
| [Contraste en Python](scripts/validate_spatial.py) | Compara tres rectángulos, dos filtros y dos índices sobre las mismas bandas mediante Shapely y NumPy. |
| [Entrega](.github/workflows/verify.yml) | GitHub Actions ejecuta pruebas de datos y navegador. Vercel exige pruebas de datos y recursos antes de publicar. |

## Ejecución

Node.js 22 o posterior. En la raíz del proyecto ejecutá los comandos y abrí http://127.0.0.1:4180.

```sh
npm ci --ignore-scripts
npm run verify
npm start
```

Para las pruebas de interfaz instalá Chromium con `npx playwright install chromium` y ejecutá `npm run test:browser`. Las pruebas de navegador bloquean conexiones externas, verifican los archivos locales y descargan un CSV. Usá `npm run test:production` para consultar el dominio publicado. El protocolo para reconstruir los históricos está en [VALIDATION-V5.md](VALIDATION-V5.md).

En Vercel importá el repositorio completo, framework Other. El archivo [vercel.json](vercel.json) configura instalación, verificación, salida estática en `out`, rutas y funciones Node de 60 segundos. Publicar solo la carpeta estática omite las consultas en vivo.

## Límites

Para vegetación se admiten rectángulos de hasta 5.000 km² y 32 bloques según la proyección, entre 80° S y 80° N y sin cruzar el antimeridiano. El mayor histórico comprobado cubre 1.008,53 km². Los nuevos trabajos requieren conexión y una pestaña abierta. Las fechas sin cobertura completa de bloques quedan pendientes. Si falta una edición y el catálogo identifica otra anterior del mismo producto, fecha y tesela, la edición usada figura en el expediente. Los agregados almacenados no incluyen archivos GeoTIFF enteros.

Para clima se admiten hasta 400 celdas. NASA POWER/MERRA‑2 es reanálisis. El piloto histórico de IMERG permanece separado. Si varía la superficie válida, se suspende el valor p zonal de vegetación. La aplicación no atribuye causas ni predice incendios.

[Metodología](https://terramind-global.vercel.app/global-methodology.html) · [Piloto original](https://terramind-global.vercel.app/pilot.html) · [Tareas interactivas](https://terramind-global.vercel.app/ruta)

Versión de portfolio posterior al prototipo del evento. No se presenta como trabajo hecho durante la competencia.
