# TerraMind Tierras · Argentina

[Comparador](https://terramind-global.vercel.app/tierras) para revisar dos ofertas de tierra rural destinadas a arrendamiento. El análisis departamental es contexto. El módulo de NASA se usa para explorar un punto o una superficie delimitada por separado. Los valores en USD provienen exclusivamente del usuario o de un ejemplo ficticio que se activa de forma explícita.

## Base reproducible

1. Ejecutá `python scripts/tierras.py` con Python 3.10 o posterior. Para usar archivos ya descargados, pasá la carpeta que contiene `soja.csv` y `departamentos.geojson` como único argumento.
2. El generador crea `out/tierras.json` con las URL y las huellas SHA-256 de los originales. Los proveedores pueden actualizar los archivos. Si cambian, revisá las diferencias antes de reemplazar la copia publicada.
3. Corré `npm ci`, `npm run verify` y `npm start`. Abrí [la versión local](http://127.0.0.1:4180/tierras).

**Fuentes.** Dirección de Estimaciones Agrícolas, MAGyP, [serie de soja](https://datos.magyp.gob.ar/dataset/soja-siembra-cosecha-produccion-rendimiento), [CSV](https://datos.magyp.gob.ar/dataset/8ae4865f-d2f2-45a2-9343-7a4a12728a90/resource/ba694aa3-99d2-4d7d-9936-60f88e36ad9a/download/soja-serie-1941-2024.csv), [licencia CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Límites y centroides de departamentos y partidos de [Georef, fuente IGN](https://www.argentina.gob.ar/georef/descarga-de-la-base-completa). Adaptación de TerraMind mediante recorte, cruce y visualización. Sin aval institucional.

- Diez campañas 2015/16 a 2024/25. De 2.746 filas, 18 quedan fuera por falta de correspondencia exacta de código con el recorte de Georef (06217, 34000 y 18000). No se asignan por parecido de nombres.
- De las 2.728 restantes, siete tienen cero hectáreas cosechadas y rinde sin definir. Hay 2.721 valores válidos, 296 distritos con registro en 15 provincias y 247 con diez rindes válidos. Un registro ausente y una campaña sin cosecha son categorías distintas.
- Cada registro contiene hectáreas sembradas, hectáreas cosechadas, producción en toneladas y rinde publicado en kg/ha cosechada. Se conserva el valor oficial aunque difiera del cociente de las cantidades redondeadas. El rinde por superficie cosechada puede ocultar pérdidas de área. Consultá ambas superficies en el CSV.
- Mediana y mínimo sobre las mismas campañas disponibles en A y B, con igual peso y un mínimo descriptivo de cinco pares. Sin relleno. Se muestran todos los valores disponibles en el gráfico. La comparación no prueba diferencias estadísticamente significativas.
- El mapa es orientativo. Usa una proyección equirectangular con escala horizontal ajustada y polígonos departamentales. El enlace desde el explorador toma el centro de la selección, incluso si abarca varios distritos. No asigna un lote a catastro.

## Supuestos financieros

Para un año en USD, sin apalancamiento, reventa ni actualización cambiaria. El usuario define costos, tasa objetivo y reducción del alquiler cobrado. Ningún rinde o índice satelital alimenta el cálculo.

- Capital = superficie total × precio unitario × (1 + gastos de compra en fracción).
- Flujo = hectáreas arrendables × alquiler anual por hectárea arrendable − gastos anuales totales del dueño.
- Tasa simple = flujo / capital. La sensibilidad reduce el cobro bruto, manteniendo los costos constantes.
- Alquiler necesario = (objetivo en fracción × capital + gastos anuales) / hectáreas arrendables.
- Precio compatible por ha = flujo / tasa objetivo / superficie total / (1 + gastos de compra en fracción). Sin solución positiva con flujo no positivo. El precio es un umbral condicionado a los supuestos y no una tasación.

Ejemplo ficticio A en las pruebas. 100 ha totales, 90 arrendables, USD 5.000 por ha, 5 % de gastos de compra, alquiler de USD 300 por ha arrendable y gastos anuales de USD 3.500. Sobre USD 525.000 de capital, el flujo de USD 23.500 da 4,48 %. Si se cobra 20 % menos, baja a 3,45 %. La tasa objetivo inicial del 4 % es ilustrativa.

Los importes y controles se procesan en la página y se incluyen en la impresión. No se envían a un servidor ni se agregan a la URL o al CSV. El PDF puede contener información sensible. Verificá antes de compartir. Consultá a profesionales locales sobre contrato, suelos, permisos, titularidad, fiscalidad y restricciones aplicables.
