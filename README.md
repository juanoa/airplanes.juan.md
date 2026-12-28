# Mi hangar

Prototipo local con Vite y Three.js. Ejecuta `npm ci` y `npm run dev`. Para compilar usa `npm run build`.

Pulsa el contador de aviones para ver la flota completa o saltar a un modelo. Pulsa una aeronave para consultar sus vuelos y selecciona una ruta para obtener la matrícula y los horarios. Las etiquetas se ocultan al alejar la cámara.

## Datos

Regenera el historial con `python3 import.py /ruta/al/FlightyExport.csv`. El importador omite cancelaciones, reservas, asientos y notas. El JSON y la aplicación compilada contienen información personal de viajes. Revisa esos datos antes de publicar.

La fecha de corte en fleet.js corresponde a la exportación del 28 de diciembre de 2026. Se agrupan los vuelos por aerolínea comercial y nombre de modelo de Flighty. Los cinco posteriores al corte y el IB3879 sin modelo aparecen solo en Mis vuelos. Cuatro datos de modelo ausentes se completan por matrícula como CRJ1000 según [EC-LJS y EC-LJT](https://rzjets.net/aircraft/?frstatus=3&parentid=125&typeid=338), [EC-MLC](https://www.planespotters.net/airframe/bombardier-crj-1000-ec-mlc-iberia-regional/e5ovdg) y [EC-MXA](https://www.planespotters.net/airframe/bombardier-crj-1000-ec-mxa-iberia-regional/ek7wz1).

Para probar con el servidor en marcha, ejecuta `npx playwright install chromium` y `APP_URL=http://localhost:5173 npm test`, ajustando el puerto. Los recuentos de la prueba corresponden al CSV del 28 de diciembre de 2026.

## Modelos

[A320, B737, A350 y B787 de amvlab](https://github.com/amvlab/aircraft-models), variantes sin logotipos, bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Se han adaptado orientación, escala, pintura, ventanillas y tren de aterrizaje en tiempo de ejecución. Las libreas y variantes son aproximaciones. El A319 y A321 usan la geometría del A320, y el A330 usa la del A350. Los aviones regionales se generan con Three.js.
