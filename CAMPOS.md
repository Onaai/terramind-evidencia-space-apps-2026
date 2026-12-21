# TerraMind Campos · Córdoba

[Explorar ofertas](https://terramind-global.vercel.app/campos) · [Simular alquiler](https://terramind-global.vercel.app/tierras)

## Alcance y trazabilidad

El catálogo es un recorte histórico. Las áreas medidas se calculan sobre un contorno catastral o aportado por el usuario. Una oferta puede agrupar varias parcelas o incluir solo una fracción de una. Hay que corroborar plano y nomenclatura.

- [OMI rural](https://www.idecor.gob.ar/observatorio-del-mercado-inmobiliario-el-mapa-abierto-con-los-datos-de-2025/), IDECOR. Archivo de 6.125 referencias. Se seleccionan 1.015 identificadores de Oferta Publicada de 2022–2025 en dólares con superficie e importe positivos y uso agrícola, mixto, lechero, ganadero, frutihortícola o forestal. Se excluyen ventas y tasaciones. Hay posibles republicaciones y errores en origen. El precio por hectárea es el cociente de los importes publicados. No se corrige por moneda, antigüedad o mejoras.
- Departamento según punto OMI y límites generalizados Georef, [método](TIERRAS.md). 1.008 coincidencias y siete sin asignar. Se exige un mínimo de cinco avisos adicionales del mismo año, uso y departamento con entre 0,5 y 2 veces la superficie para mostrar la mediana descriptiva.
- [IDECOR WFS](https://www.idecor.gob.ar/como-usar-datos-de-mapas-cordoba-con-servicios-wfs/). Capas omi_rural, parcelas y cartas_suelo_unidas_2025_ip. Se requiere que una única parcela rural contenga el punto. IP ponderado por intersección, con cobertura entre 95 y 100,1 % y valores válidos de 1 a 100. Si no hay carta o el servicio no devuelve la geometría completa se omite el promedio. El IP no es una calificación financiera.
- [Global river flood hazard maps](https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/CEMS-GLOFAS/flood_hazard/README.txt). Baugh et al. (2024), Copernicus Emergency Management Service, v2.1.2, RP100, teselas 74 y 75, 3 segundos de arco. Se extraen las cuatro clases de profundidad y se intersecta cada franja con el polígono. NoData y valores sin clase se dejan sin interpretar. No se suman como superficie segura. No mide probabilidad individual, anegamiento pluvial o frecuencia observada. Los artefactos del modelo pueden ser importantes, especialmente cerca de cauces pequeños.
- Las áreas usan integración esférica con radio 6.371.008,8 m y recorte en coordenadas geográficas. No sustituyen mensura. Para un dibujo o archivo se admite un anillo simple WGS84, sin huecos, de 3 a 500 vértices, hasta 0,13° en cada eje. Los límites cargados se procesan en el navegador. El servidor recibe el rectángulo de consulta o punto solicitado y lo usa para consultar IDECOR. OpenStreetMap recibe las solicitudes de teselas visibles.
- Los datos derivados de Mapas Córdoba se redistribuyen con [CC BY-SA 4.0](https://www.idecor.gob.ar/terminos-y-condiciones/). Las grillas adaptadas de CEMS © Unión Europea 2026 mantienen [CC BY 4.0](https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/CEMS-GLOFAS/flood_hazard/copyright.txt). La licencia del código no reemplaza las de los datos. Leaflet y polygon-clipping se copian con sus licencias durante la compilación.

## Reproducir y verificar

1. Node 22. Ejecutá `npm ci`, `npm run verify`, `npm start` y abrí [Campos local](http://127.0.0.1:4180/campos).
2. Para actualizar, creá un directorio vacío y ejecutá `node scripts/market.mjs RUTA_DEL_DIRECTORIO`. Si hay copias en esa carpeta se reutilizan. Revisá huellas en lib/hazard.json, fechas, conteos y pruebas antes de publicar.
3. `node scripts/parcel-cases.mjs 148222 148016 147921 148226` recalcula cuatro cruces archivados. Las consultas restantes usan el servicio WFS, con caché de un día en respuestas completas. Las pruebas validan los cuatro cruces, geometría, omisión de datos y ciclo de cartera. `npx playwright install chromium` y `npm run test:browser` ejecutan pruebas de escritorio y celular sin servicios externos.
4. En el caso 148222, 99,93 ha cartográficas, IP 29,87 y 43,18 ha de señal RP100. Un control independiente con Shapely de las proporciones sobre las geometrías recortadas dio 43,21 %, 0 %, 100 % y 65,68 % respectivamente. Es una comparación geométrica, no validación de campo.

## Cartera privada

Requiere un almacén privado Vercel Blob conectado al proyecto. Sin almacenamiento configurado, se conservan favoritos locales y la nube informa el error. No se usan archivos públicos para contactos. La clave portadora aleatoria de 256 bits se entrega al crear la cartera, se guarda durante la sesión y su huella identifica el archivo privado. El usuario debe conservar su clave, puede actualizar con consentimiento o borrar su cartera. La sincronización es explícita, abrir recupera la versión guardada. La app no verifica la dirección de correo ni envía mensajes.

El equipo autorizado revisa manualmente la carpeta carteras en Vercel Storage. Solo las entradas con contact en true son pedidos de contacto. No publicar esos archivos. El límite por proceso es una protección básica, no una cuota distribuida. Para ampliar la captación, revisar privacidad, políticas de retención, verificación de correo, límites de uso y mitigación de abuso antes de hacer campañas masivas.
