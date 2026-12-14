# Validación de TerraMind Global 5

14 de diciembre de 2026 · Datos de 2015 a 2025 · Terra MOD13Q1

## Qué se comprobó

Se procesaron localmente dos series completas con el mismo lector de GeoTIFF y el mismo motor zonal que se ejecutan en Vercel. En producción se probaron consultas representativas. El archivo original del Chaco se mantuvo como referencia histórica separada. No se hicieron 506 solicitudes de fecha contra Vercel.

| Zona | km² | Recibidas | Aptas NDVI estricto | Con referencia | Menor anomalía NDVI | Inicio |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Chaco, núcleo | 112,06 | 253 | 210 | 205 | −0,206 | 2022-12-03 |
| Chaco, amplia | 1.008,53 | 253 | 199 | 188 | −0,178 | 2022-12-03 |
| Brasilia | 119,06 | 253 | 138 | 111 | −0,079 | 2022-06-10 |

Cada anomalía es la media ponderada del índice en la fecha menos el promedio del mismo intervalo de 16 días entre 2015 y 2020. Se exigen al menos cuatro años de referencia y un 95 % de superficie válida por fecha. Se conservan huecos. Las dos áreas del Chaco se superponen. Los extremos no prueban cambios permanentes, causas ni diferencias significativas entre regiones.

- **Chaco amplio**. Rectángulo de −25,15 a −24,85 de latitud y −63,15 a −62,85 de longitud. La primera ejecución procesó 252 fechas en 219 segundos. Tras resolver la edición faltante, se reutilizaron los 252 recortes verificados y se completó el último en una ejecución de 8 segundos. Ningún bloque quedó pendiente. La comprobación anterior del 1 de enero de 2025, con ocho bloques ORNL, arrojó 0,6484841809 frente a 0,6484841890 con el nuevo recorte nativo.
- **Brasilia**. Rectángulo de −15,70 a −15,60 y −48,05 a −47,95. Se recibieron 253 fechas en 194 segundos sin bloques pendientes. Su EVI mínimo respecto de la referencia se inició el 25 de mayo de 2022. El mínimo de NDVI empezó 16 días después. El indicador elegido influye en la lectura de los extremos.
- **Consultas globales**. Se observaron respuestas válidas para Argentina, España, Kenia, India, Estados Unidos y Australia. Las dos últimas requirieron reintento. La disponibilidad de un archivo y la calidad de sus píxeles son verificaciones distintas. Estas muestras no representan cobertura histórica completa en todos los países. El límite de 5.000 km² por trabajo queda por validar de extremo a extremo.

## Procedencia y excepciones

El catálogo [NASA CMR](https://cmr.earthdata.nasa.gov/search/site/docs/search/api.html) identifica [MOD13Q1.061](https://doi.org/10.5067/MODIS/MOD13Q1.061). Se descartan Aqua, otras colecciones y otras teselas. El servidor lee ventanas de NDVI, EVI, VI Quality y pixel reliability de [INPE](https://data.inpe.br/stac/browser/collections/mod13q1-6.1) o [Microsoft Planetary Computer](https://planetarycomputer.microsoft.com/dataset/modis-13Q1-061). Los archivos originales de los nuevos casos conservan cuatro bandas recortadas sin aplicar la escala. Se valida la grilla y se registra el hash SHA-256 del JSON con los enteros de la ventana. Los GeoTIFF completos y las firmas temporales no se incluyen.

Para el 13 de agosto de 2021 (A2021225), los archivos de ambas zonas apuntaban a una edición de procesamiento previa al identificador vigente de CMR. Se confirmó que las cuatro bandas correspondían al mismo producto, versión 061, fecha y tesela. La app muestra la advertencia y ambos identificadores en Pro. No se asume igualdad entre ediciones. No se hizo interpolación. Cada caso nuevo contiene 252 fechas de INPE y una de Microsoft. El núcleo del Chaco conserva la serie descargada de ORNL el 26 de noviembre, sin reconfirmar la colección de cada gránulo.

## Contraste independiente

Python construye dos meridianos sinusoidales de 2.048 segmentos por lado y calcula las intersecciones con cada celda mediante Shapely. NumPy aplica la máscara de calidad por bits. El motor de la aplicación integra el ancho horizontal por la regla de Simpson. Se usaron las mismas cuatro bandas, con dos índices y dos filtros en tres rectángulos interiores o coincidentes con la zona grande. La comprobación valida la geometría, los filtros y la agregación, sin mediciones de campo independientes.

Las tolerancias fueron 0,00001 de diferencia absoluta en cobertura e índice y 0,0000001 de error relativo en superficie. La superficie se calcula sobre la esfera de MODIS. Las tolerancias dejan margen para la discretización numérica de los bordes y son inferiores al paso 0,0001 de los índices crudos escalados. Las 3.036 decisiones de aceptación coincidieron. Se compararon 2.546 medias válidas y 490 exclusiones. La mayor diferencia absoluta de índice fue 7,661 × 10⁻⁹. [Informe por rectángulo](out/python-validation.json).

## Repetición

Con Node 22 y Python con NumPy y Shapely, desde la raíz del repositorio, ejecutá lo siguiente. Si contás con los recortes locales, descomprimí la carpeta `.validation` en la raíz para reutilizarlos.

```sh
npm ci --ignore-scripts
npm run history -- grande
npm run history -- brasilia
python -m pip install numpy==2.4.6 shapely==2.1.2
python scripts/validate_spatial.py .validation/grande
npm run verify
npm run test:production
```

El script genera cada archivo en `.validation/<zona>/snapshot.json` y el contraste en `.validation/grande/python-validation.json`. Las pruebas locales detectan cambios en los archivos publicados y las máscaras. Si se repite una descarga, los tiempos y las ediciones disponibles pueden variar. Guardá los identificadores antes de comparar.
