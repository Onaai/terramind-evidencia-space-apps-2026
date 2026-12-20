# Sensibilidad a la superficie analizada

[Probar el informe](https://terramind-global.vercel.app/evidencia#espacio) · [Descargar resultados](out/footprints.json) · [Revisar el cálculo](scripts/constant-footprint.mjs)

**Pregunta.** Si usamos los mismos píxeles en todas las fechas aptas, ¿cuánto cambia la pendiente descriptiva de NDVI?

El piloto puntual y las dos zonas de este ejercicio se analizan por separado. Las 238 observaciones del piloto pertenecen al píxel que contiene 25° S, 63° O. Para cada rectángulo se filtran los píxeles por calidad y se exige al menos un 95 % de superficie válida por fecha.

## Resultados para 2015–2025

| Medida | Chaco amplio | Brasilia |
| --- | ---: | ---: |
| Superficie inicial | 1.008,53 km² | 119,06 km² |
| Compuestos recibidos | 253 | 253 |
| Píxeles comunes a las 253 fechas | 0 | 0 |
| Fechas con cobertura suficiente | 199 | 138 |
| Píxeles comunes a esas fechas | 10.918 de 19.136 | 1.638 de 2.325 |
| Superficie común en las fechas aptas | 576,16 km² | 83,23 km² |
| Años comparables | 2017, 2020, 2023, 2025 | Ninguno |
| Sen con superficie variable | +0,002985 NDVI/año | Sin estimación |
| Sen con superficie común | +0,002002 NDVI/año | Sin estimación |

El conjunto común es un subconjunto seleccionado por su disponibilidad. Las medias pueden cambiar al perder sectores del área original. En el Chaco amplio se reduce la pendiente descriptiva en unos 0,000982 NDVI/año. Quedan solo cuatro años discontinuos. En Brasilia ningún año supera los criterios de cobertura temporal. Se mantiene suspendida la inferencia estadística en ambas zonas. El mapa representa disponibilidad de observaciones y no permite inferir deforestación.

## Cómo se calculó

1. Verificamos el hash de cada ventana de cuatro bandas frente a su comprobante archivado y comprobamos que la grilla se conserva.
2. Calculamos la fracción de cada píxel que intersecta el rectángulo en la proyección sinusoidal de MODIS. Aplicamos el filtro estricto al NDVI y contrastamos cada resultado con la serie zonal publicada.
3. Intersectamos las máscaras de las 253 fechas. Al quedar vacía la intersección, realizamos un segundo análisis restringido explícitamente a las fechas que cumplen el umbral espacial.
4. Sobre esas mismas fechas, aplicamos a cada media anual la ponderación por duración nominal y exigimos cobertura anual del 80 % y presencia en las cuatro estaciones. Usamos los mismos años para ambas pendientes de Sen. Los valores ausentes quedan sin completar.

## Reproducción

Con Node 22 o superior, desde la raíz del proyecto, usá las ventanas locales en `.validation/grande` y `.validation/brasilia`. Si ya tenés el ZIP de recortes, descomprimilo en la raíz. Si no, reconstruí las ventanas con `npm run history -- grande` y `npm run history -- brasilia`. Una edición distinta del proveedor puede modificar los hashes. En ese caso la comprobación detiene el cálculo para evitar mezclar ediciones.

```sh
npm ci --ignore-scripts
node scripts/constant-footprint.mjs
npm run verify
```

El archivo generado contiene la grilla, los años y pendientes y una máscara por zona. Un punto indica exterior, 0 indica exclusión en alguna fecha apta y 1 indica pertenencia al conjunto común. La comparación independiente con Shapely está en [VALIDATION-V5.md](VALIDATION-V5.md).
