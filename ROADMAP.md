# TerraMind Global · Hoja de ruta

[Lista interactiva](https://terramind-global.vercel.app/ruta) · [Caso de estudio](https://terramind-global.vercel.app/proyecto)

## Diagnóstico

El caso archivado es reproducible. La prueba de descarga MODIS en producción devolvió HTTP 502 y la conexión directa a ORNL agotó el tiempo de espera. El límite de 5.000 km² es un límite de diseño. El histórico completo se verificó en 112,06 km² y una fecha en 1.008,53 km².

El próximo hito es publicar evidencia de un trabajo extenso completo y su recuperación tras una interrupción. Fuego, agricultura y nuevas fuentes quedan para después de estabilizar ese flujo.

## 01 · Hacer confiable la demo

- [x] **Mantener un caso real disponible sin conexión a ORNL**  
  Abrir el Chaco, cambiar NDVI por EVI y recuperar el valor, la cobertura y el comprobante de cualquier fecha.

- [ ] **Recuperar la descarga global en vivo**  
  Registrar el error de ORNL desde dos redes. Validar un proveedor alternativo o restablecer el servicio. Comparar fechas, píxeles, calidad y unidades con el archivo antes de habilitarlo.

- [ ] **Validar el histórico en una zona extensa**  
  Procesar las 253 fechas en el rectángulo de 1.009 km². Publicar tiempos, bloques pendientes y fechas aceptadas. Hoy solo se verificó una fecha en esa superficie.

- [ ] **Estimar el costo antes de consultar**  
  Mostrar bloques, solicitudes previstas y límites antes de iniciar. Probar que una selección fuera de rango se rechaza sin llamadas externas.

- [ ] **Automatizar las pruebas de publicación**  
  Ejecutar las pruebas en cada cambio. Abrir el caso en móvil y escritorio, cambiar de índice y verificar el CSV sin consultar NASA en vivo.

## 02 · Demostrar rigor científico

- [x] **Distinguir señal, cobertura y referencia**  
  Reproducir 253 fechas, 210 aptas y 205 anomalías comparables. Conservar los huecos y enlazar la consulta por fecha.

- [ ] **Contrastar el recorte con otra herramienta**  
  Comparar tres áreas con un cálculo independiente en QGIS o Python. Publicar diferencias de superficie, bordes y NDVI con tolerancias justificadas.

- [ ] **Evaluar una máscara espacial constante**  
  Comparar la serie actual con una que conserve los mismos píxeles válidos. Documentar la superficie perdida y los cambios de pendiente antes de habilitar inferencia.

- [ ] **Agregar un segundo caso reproducible**  
  Archivar una zona de otro ecosistema con sus comprobantes y calidad. Explicar qué comparaciones entre zonas serían válidas.

## 03 · Convertirlo en un caso de portfolio

- [x] **Contar el problema con datos explorables**  
  Presentar la pregunta, una visualización interactiva, el resultado y los límites en una ruta pública enlazada al explorador.

- [ ] **Probarlo con cinco personas**  
  Pedir que encuentren la mayor anomalía y expliquen qué significa. Publicar resultados anónimos, errores y cambios de diseño. No atribuir impacto sin evidencia.

- [ ] **Auditar accesibilidad y rendimiento**  
  Documentar una prueba de teclado, lector de pantalla, contraste y zoom al 200 %. Medir la carga móvil antes y después de optimizar.

- [ ] **Mostrar el aporte individual**  
  Emi y Tomi documentan sus contribuciones reales, con cambios enlazados, una decisión técnica y una limitación que resolvió cada uno.

- [ ] **Grabar una demo breve y sumar inglés**  
  Publicar un recorrido subtitulado de 30 segundos. Mostrar pregunta, anomalía y limitación. Enlazar el video y un resumen en inglés desde GitHub.
