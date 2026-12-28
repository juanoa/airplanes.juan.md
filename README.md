# My Hangar

A local prototype built with Vite and Three.js. Run `npm ci` to install dependencies and `npm run dev` to start the development server. Run `npm run build` to create a production build.

Select **Aircrafts** to see the full fleet or jump to a model. Select an aircraft to see its flights, then select a route to see its registration and flight times. Aircraft labels disappear when you zoom out.

## Flight data

Regenerate the flight history with `python3 import.py /path/to/FlightyExport.csv`. The importer skips cancelled flights and flights dated after the import day. It omits booking details, seats and notes. The JSON file and production build contain personal travel information. Review the data before publishing.

The fleet groups flights by marketing airline and Flighty aircraft model. Flight IB3879, whose model is unknown, appears only in Flights. Four aircraft with missing model data were identified as CRJ1000s using the registration records for [EC-LJS and EC-LJT](https://rzjets.net/aircraft/?frstatus=3&parentid=125&typeid=338), [EC-MLC](https://www.planespotters.net/airframe/bombardier-crj-1000-ec-mlc-iberia-regional/e5ovdg) and [EC-MXA](https://www.planespotters.net/airframe/bombardier-crj-1000-ec-mxa-iberia-regional/ek7wz1).

With the development server running, run `npx playwright install chromium` and `APP_URL=http://localhost:5173 npm test`. Adjust the port as needed. The test counts match the 28 December 2026 CSV export.

The flight detail maps use public-domain land geometry from [Natural Earth](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-land/) and airport coordinates from [OurAirports](https://ourairports.com/data/). The map data ships with the site.

## Models and logos

The scene uses original AC3D files and textures from [FlightGear AI Aircraft](https://gitlab.com/flightgear/fgdata/-/tree/9f50a03d5a1ccef394feb378b3ac132d9bddefac/AI/Aircraft), licensed under the [GPL v2](public/flightgear/LICENSE.md). The [asset inventory](public/flightgear/sources.json) records the source revision and file paths. The loader in `aircraft.js` transforms the coordinates and applies the adaptations in memory.

| Geometry | FlightGear liveries | Adaptations |
| --- | --- | --- |
| 737-800 | Ryanair and Air Europa | Shanghai Airlines |
| A319 | Iberia | |
| A320 | Iberia, TAP and Vueling | Volotea with A319 details. Iberia, Vueling and PLAY A320neos with adjusted engines and wingtips |
| A321 | Iberia, Vueling and Wizz Air | TAP A321neo with adjusted engines and wingtips |
| A330-900 | TAP | |
| A350-900 | | China Eastern |
| 787-9 | | Shanghai Airlines |
| CRJ900 | Iberia Regional | Geometry scaled to represent the CRJ1000 |
| ERJ145 | | Transair |

Registrations printed on some textures belong to the aircraft used as a reference by the livery artist. Each flight's details show its actual registration when available. The models represent aircraft types and liveries in general.

The logos in the flight details and adapted liveries come from [Jxck-S/airline-logos](https://github.com/Jxck-S/airline-logos). Most icons in `public/marks` come from `radarbox_logos`. WMT and GTS come from `flightaware_logos`. Most files ending in `-full` come from `avcodes_banners`. The GTS banner comes from `fr24_banners`. The marks belong to their respective airlines and identify them in this personal project. The upstream logo repository does not grant a general redistribution licence.

Set `GALLERY=1` when running the tests to save all 20 side views as `/tmp/jet0.jpg` through `/tmp/jet19.jpg`.
