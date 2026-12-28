# Mi hangar

Prototipo local con Vite y Three.js. Ejecuta `npm ci` y `npm run dev`. Para compilar usa `npm run build`.

Pulsa el contador de aviones para ver la flota completa o saltar a un modelo. Pulsa una aeronave para consultar sus vuelos y selecciona una ruta para obtener la matrícula y los horarios. Las etiquetas se ocultan al alejar la cámara.

## Datos

Regenera el historial con `python3 import.py /ruta/al/FlightyExport.csv`. El importador omite cancelaciones, reservas, asientos y notas. El JSON y la aplicación compilada contienen información personal de viajes. Revisa esos datos antes de publicar.

La fecha de corte en fleet.js corresponde a la exportación del 28 de diciembre de 2026. Se agrupan los vuelos por aerolínea comercial y nombre de modelo de Flighty. Los cinco posteriores al corte y el IB3879 sin modelo aparecen solo en Mis vuelos. Cuatro datos de modelo ausentes se completan por matrícula como CRJ1000 según [EC-LJS y EC-LJT](https://rzjets.net/aircraft/?frstatus=3&parentid=125&typeid=338), [EC-MLC](https://www.planespotters.net/airframe/bombardier-crj-1000-ec-mlc-iberia-regional/e5ovdg) y [EC-MXA](https://www.planespotters.net/airframe/bombardier-crj-1000-ec-mxa-iberia-regional/ek7wz1).

Para probar con el servidor en marcha, ejecuta `npx playwright install chromium` y `APP_URL=http://localhost:5173 npm test`, ajustando el puerto. Los recuentos de la prueba corresponden al CSV del 28 de diciembre de 2026.

## Modelos y logotipos

La escena carga los archivos AC3D y las texturas originales de [FlightGear AI Aircraft](https://gitlab.com/flightgear/fgdata/-/tree/9f50a03d5a1ccef394feb378b3ac132d9bddefac/AI/Aircraft) con [licencia GPL v2](public/flightgear/LICENSE.md). El [inventario](public/flightgear/sources.json) registra la revisión y las rutas de cada archivo. El lector de aircraft.js transforma las coordenadas y aplica las adaptaciones en memoria.

| Geometría | Pinturas de FlightGear | Adaptaciones |
| --- | --- | --- |
| 737-800 | Ryanair y Air Europa | Shanghai Airlines |
| A319 | Iberia | |
| A320 | Iberia, TAP y Vueling | Volotea con detalles del A319. A320neo de Iberia, Vueling y PLAY con motores y puntas de ala ajustados |
| A321 | Iberia, Vueling y Wizz Air | A321neo de TAP con motores y puntas de ala ajustados |
| A330-900 | TAP | |
| A350-900 | | China Eastern |
| 787-9 | | Shanghai Airlines |
| CRJ900 | Iberia Regional | Geometría escalada para representar el CRJ1000 |
| ERJ145 | | Transair |

Las matrículas impresas en algunas texturas corresponden al ejemplar usado por el autor de la librea. Las matrículas de los vuelos están en las fichas. Estas representaciones no pretenden reproducir un ejemplar o fecha concretos.

Las marcas de las fichas y las pinturas adaptadas proceden de [Jxck-S/airline-logos](https://github.com/Jxck-S/airline-logos). Los símbolos de public/marks proceden de radarbox_logos excepto WMT y GTS, de flightaware_logos. Los archivos con sufijo -full proceden de avcodes_banners excepto GTS, de fr24_banners. Las marcas pertenecen a cada aerolínea y se utilizan para identificarla en este proyecto personal. El repositorio de logotipos no concede una licencia general de redistribución.

La variable de entorno GALLERY=1 al ejecutar las pruebas permite revisar las 20 vistas laterales en /tmp/jet0.jpg a /tmp/jet19.jpg.
