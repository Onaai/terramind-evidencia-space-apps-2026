# TerraMind 8 · Operación del mercado rural

Proyecto individual de Emi. [Mercado](https://terramind-global.vercel.app/invertir) · [English](https://terramind-global.vercel.app/en) · [Prueba](https://terramind-global.vercel.app/invertir#study).

## Ejecución

Con Node 22 o superior, ejecutar `npm ci`, `npm run verify` y `npm start`. Abrir http://127.0.0.1:4180/invertir o /en. Para las pruebas de navegación, instalar Chromium con `npx playwright install chromium` y ejecutar `npm run test:browser`. La carpeta out incluye recursos de publicación. Usar el servidor para las funciones /api. Las pruebas usan datos aislados. En local sin Vercel Blob se pueden consultar fichas, guardar en el navegador y simular. Las escrituras remotas fallan explícitamente.

## Precios y límites

La lista de seguimiento de [Ávalo Propiedades](https://avalopropiedades.com/) está en lib/feeds.json. El catálogo inicial incluye 15 fichas de cuatro provincias. Cada dirección se revisa individualmente. Para agregar una ficha comprobar venta, descripción, localidad, departamento, unidad USD total y superficie. Descartar contradicciones, consultar condiciones y permisos de la fuente antes de ampliar el uso comercial. El proceso no incorpora automáticamente nuevos inmuebles. Evitar inferir valor de cierre, disponibilidad, aptitud o representatividad del mercado local. El uso consignado es una categoría orientativa. La renta anual usa los supuestos del visitante y las fórmulas de [Tierras](TIERRAS.md).

`node scripts/offers.mjs` actualiza out/market.json desde las fichas. En producción /api/daily requiere CRON_SECRET como Bearer y se programa en Vercel una vez por día a las 09:15 UTC con tolerancia del proveedor. Revisa título, área declarada, precio, localidad, provincia y señales de retiro. Guarda un archivo privado en precios/v1.json. Un cambio muestra el precio anterior. Se ocultan errores, avisos retirados y verificaciones de más de 48 horas. /api/market consulta la última copia o usa la inicial si falla el almacenamiento. Supervisar estado, checked y attempt. El operador puede repetir la revisión. Si falla toda la fuente se conserva la última copia hasta el límite de 48 horas con su fecha original. La tarea programada se ejecuta en producción. La cartera de [Córdoba](CAMPOS.md) permanece separada.

## Parcelas

La ubicación de referencia procede del departamento o partido en tierras.json. No se relaciona una parcela con un aviso sin evidencia. El trazado manual mide sobre una esfera y no verifica jurisdicción, título ni mensura. Datos cartográficos © [OpenStreetMap](https://www.openstreetmap.org/copyright). Al navegar se consultan servicios cartográficos externos.

* Buenos Aires usa la capa idera:Parcela de [ARBA](https://ideba.gba.gob.ar/es/node/329).
* Entre Ríos usa sit_catastro:vwm_parcelario_base del servicio [ATER](https://www.ater.gov.ar/ater2/Catastro/visorabierto.asp). Conservar su estado de validación.
* En ambos casos una consulta WFS acota candidatas y prueba la inclusión del punto dentro del polígono, excluyendo huecos. Si hay ambigüedad o respuesta parcial, dibujar o consultar la fuente.
* Santa Fe muestra SCIT mediante la capa buscadorParcelas del [WMTS de IDESF](https://www.santafe.gob.ar/idesf/geowebcache/service/wmts?SERVICE=WMTS&REQUEST=GetCapabilities&VERSION=1.0.0), con respaldo WMS a partir de zoom 13. Identificadores y límites son una imagen de la vista actual, sin descarga vectorial ni almacenamiento. [Metadatos del SCIT](https://www.santafe.gob.ar/idesf/catalogo/srv/spa/csw?request=GetRecordById&service=CSW&version=2.0.2&elementSetName=full&outputSchema=http://www.isotc211.org/2005/gmd&id=5db49e20-eb2c-11de-ac11-00145e46faf9) del 17/08/2026, origen 18/08/2009. Respetar las [restricciones de uso](https://www.santafe.gov.ar/idesf/geoportal/paginas/restricciones-de-uso). Medición manual.
* Córdoba conserva el servicio parcelario previo. Solo en /campos se analizan suelos e inundabilidad bajo sus condiciones de cobertura.

## Gestión privada y validación

Vincular Blob privado con BLOB_READ_WRITE_TOKEN. Usar un código de operador aleatorio de 32 bytes representado por 64 caracteres hexadecimales en minúscula. Guardar solo su SHA-256 hexadecimal en TM_OPERATOR_HASH. /operador pide el código y lo mantiene en memoria. Cada acceso devuelve hasta 100 registros por sección. Para más volumen se necesita paginación, límites distribuidos y política de retención. Las solicitudes se guardan con correo y selección. Los códigos privados de seguimiento se guardan en el navegador. Se permite borrar antes de abrir el checkout. Las solicitudes son independientes del inicio de sesión.

Compartir el enlace del piloto con compradores e inmobiliarias. Pedirles que encuentren el precio por ha, expliquen qué ubica el mapa y simulen renta. Recoger comprensión de precio y mapa, utilidad 1–5 y principal barrera. Se registra rol autodeclarado, idioma, fecha, versión y respuestas. El participante puede retirar su respuesta conservando el navegador. No se pide nombre ni correo para el piloto. La deduplicación por código del navegador no demuestra identidades únicas. Verificar por separado la participación real de cinco personas antes de publicar conclusiones. Las pruebas automáticas nunca cuentan.

## Integraciones optativas

Registrar variables privadas de producción y volver a desplegar. Revisar el origen público en lib/desk.js si se cambia el dominio. No subir claves al repositorio.

* Sin dominio, solo el operador puede solicitar un enlace de prueba para la dirección de su propia cuenta de Resend mediante onboarding@resend.dev con RESEND_API_KEY. El correo público requiere RESEND_API_KEY y TM_FROM de un remitente verificado en [Resend](https://resend.com/docs/api-reference/emails/send-email). La misma operación de acceso crea o recupera la cuenta de favoritos. El enlace de un uso vence en 15 minutos. Una nueva sesión reemplaza la anterior y vence en siete días. Los códigos del archivo histórico siguen independientes.
* Cada interesado pide una revisión gratuita de cotización. El operador fija importe final en ARS y plazo de entrega, confirma y publica durante siete días. El cliente consulta con su código y debe aceptar para abrir [Checkout Pro](https://www.mercadopago.com.ar/developers/es/reference/online-payments/checkout-pro-preferences/create-preference/post). El operador puede avisar por correo con confirmación manual si está habilitado.
* Requiere MP_ACCESS_TOKEN y MP_WEBHOOK_SECRET de Mercado Pago. El ID del vendedor se obtiene de la preferencia. Opcionalmente fijar MP_COLLECTOR_ID para restringirlo a una cuenta específica. Con un token TEST- se desactivan los cobros públicos. Configurar [notificaciones](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/resources/notifications/webhooks) de pagos en https://terramind-global.vercel.app/api/desk?event=mp. Se verifica firma y luego el pago directamente con el proveedor, cuenta cobradora, referencia, moneda, importe y modo real. La redirección nunca marca pagado. Reembolsos y contracargos detectados pasan a revisión. Antes de habilitar cobros reales verificar el comercio, condiciones, privacidad, documentación fiscal y el circuito completo en un entorno de prueba. Los dobles de prueba locales no acreditan una operación comercial real.
