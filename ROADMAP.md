# TerraMind Global · Hoja de ruta

[Lista interactiva](https://terramind-global.vercel.app/ruta) · [Caso de estudio](https://terramind-global.vercel.app/proyecto)

## Diagnóstico

El motor consulta Terra MOD13Q1.061 sin depender de ORNL. Se verificaron dos históricos nuevos, de 1.008,53 km² y 119,06 km². Cada uno incluye un compuesto de la misma colección con un procesamiento previo. [Evidencia y reproducción](VALIDATION-V5.md).

El próximo hito es estimar el trabajo antes de consultar, evaluar la máscara espacial constante y probar la experiencia con usuarios. El límite de 5.000 km² es de diseño. No se ha probado un histórico de esa extensión.

## 01 · Hacer confiable la demo

- [x] **Mantener un caso real disponible sin conexión a ORNL**  
  Abrir el Chaco, cambiar NDVI por EVI y recuperar el valor, la cobertura y el comprobante de cualquier fecha.

- [x] **Recuperar la descarga global en vivo**  
  Se verificaron cuatro bandas MOD13Q1.061 desde NASA CMR, INPE y Microsoft Planetary Computer. Vercel respondió en Argentina y España. La disponibilidad varía por fecha y ubicación.

- [x] **Validar el histórico en una zona extensa**  
  Se recuperaron las 253 fechas de 1.008,53 km² en el Chaco. Pasaron el filtro estricto 199 fechas y quedaron 188 anomalías comparables por índice.

- [ ] **Estimar el costo antes de consultar**  
  Mostrar bloques, solicitudes previstas y límites antes de iniciar. Probar que una selección fuera de rango se rechaza sin llamadas externas.

- [x] **Automatizar las pruebas de publicación**  
  Vercel exige las pruebas de datos antes de publicar. GitHub Actions comprueba la navegación de escritorio y móvil y la descarga de CSV sin depender de servicios externos.

## 02 · Demostrar rigor científico

- [x] **Distinguir señal, cobertura y referencia**  
  Reproducir 253 fechas, 210 aptas y 205 anomalías comparables. Conservar los huecos y enlazar la consulta por fecha.

- [x] **Contrastar el recorte con otra herramienta**  
  Python y Shapely verificaron las 253 fechas en tres rectángulos. Ambos motores coincidieron en las exclusiones. La diferencia máxima en los índices fue inferior a 0,000000008.

- [ ] **Evaluar una máscara espacial constante**  
  Comparar la serie actual con una que conserve los mismos píxeles válidos. Documentar la superficie perdida y los cambios de pendiente antes de habilitar inferencia.

- [x] **Agregar un segundo caso reproducible**  
  El caso de Brasilia cubre 119,06 km². Se recuperaron las 253 fechas. Se muestran la calidad y los límites de la comparación entre zonas.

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
