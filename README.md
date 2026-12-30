# My Hangar

A local prototype built with Vite and Three.js. Run `pnpm install --frozen-lockfile` to install dependencies and `pnpm dev` to start the development server. Run `pnpm build` to create a production build.

Select **Aircrafts** to see the full fleet or jump to a model. Select an aircraft to see its flights, then select a route to see its registration and flight times. Aircraft labels disappear when you zoom out.

## Flight data

Regenerate the flight history with `python3 import.py /path/to/FlightyExport.csv`. The importer skips cancelled flights and flights dated after the import day. It omits booking details, seats and notes. The JSON file and production build contain personal travel information. Review the data before publishing.

The fleet groups flights by marketing airline and Flighty aircraft model. Flight IB3879, whose model is unknown, appears only in Flights. Four aircraft with missing model data were identified as CRJ1000s using the registration records for [EC-LJS and EC-LJT](https://rzjets.net/aircraft/?frstatus=3&parentid=125&typeid=338), [EC-MLC](https://www.planespotters.net/airframe/bombardier-crj-1000-ec-mlc-iberia-regional/e5ovdg) and [EC-MXA](https://www.planespotters.net/airframe/bombardier-crj-1000-ec-mxa-iberia-regional/ek7wz1).

With the development server running, run `pnpm exec playwright install chromium` and `APP_URL=http://localhost:5173 pnpm test`. Adjust the port as needed. The test counts match the 28 December 2026 CSV export.

The flight detail maps use public-domain land geometry from [Natural Earth](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-land/) and airport coordinates from [OurAirports](https://ourairports.com/data/). The map data ships with the site.

## Aircraft specifications

The aircraft sheet uses model-level reference figures. Typical seating and advertised range depend on the manufacturer's reference configuration. The Embraer RJ145 range is for the EP variant flown by [Transair](https://www.flightradar24.com/data/airlines/gts/fleet).

- Airbus technical figures and service years come from the [2024 annual report](https://www.airbus.com/sites/g/files/jlcbta136/files/2025-04/Airbus%2520Annual%2520Report%25202024.pdf#page=36). The [A350 programme timeline](https://www.airbus.com/sites/g/files/jlcbta136/files/2022-04/Airbus-A350-Family-Facts-and-Figures%20April-2022.pdf#page=4) dates the first commercial flight to 2015.
- Boeing figures come from the [737 NG](https://www.boeing.com/Commercial/737ng) and [787 Dreamliner](https://www.boeing.com/commercial/787) technical tables. The debut years follow [Boeing's 737-800 first delivery announcement](https://boeing.mediaroom.com/1998-04-23-First-Boeing-Next-Generation-737-800-Goes-To-Hapag-Lloyd) and the [New Zealand Civil Aviation Authority report](https://www.aviation.govt.nz/assets/publications/annual-reports/CAA_Ann_Rep_2014.pdf#page=22).
- CRJ1000 figures come from the [Bombardier brochure](https://mhirj.com/themes/bca/pdf/Bombardier_CRJ_Series_Brochure.pdf#page=18) and the debut year from [Bombardier's Air Nostrum release](https://www.airport-suppliers.com/supplier-press-release/civil-aircraft-manufacturer-12/).
- ERJ145 figures come from the [Embraer airport planning manual](https://www.embraer.com/media/2q1d040a/erj-emb-145_apm_140.pdf#page=20), [EP specifications](https://www.quicklinkaviation.com/pdf/Embraer_spec_ERJ145_web-EN.pdf#page=2), and [ERJ145 service history](https://www.airport-technology.com/projects/erj145/).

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

## Night lighting

Settings → Display → Dark mode overrides the system theme until the page reloads. Reduced motion freezes traffic and rotating beams. The lighting represents powered aircraft parked with engines off. Position lights and fin illumination stay steady. Engine warning beacons, high-intensity strobes, taxi and landing lights stay off in this scene. The [FAA guidance on aircraft lights](https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap4_section_3.html) explains the operational distinction.

The [position light colours](https://www.law.cornell.edu/cfr/text/14/25.1385) and [horizontal sectors](https://www.law.cornell.edu/cfr/text/14/25.1387) are red to port, green to starboard (110° each), and white aft (140°). The shader softens the boundaries and retains a dim halo outside the main sector for readability. Coordinates in `lighting.js` are estimates measured on the local meshes. Each visible assembly represents its lamps together.

| Aircraft | Aft white light | Placement references |
| --- | --- | --- |
| A319, A320, A321 and neo variants | Tail | [A320 family reference, §2-10-0](https://aircraft.airbus.com/sites/g/files/jlcbta126/files/2024-06/AC_A320_0624.pdf#page=105) |
| A330-900, A350-900 | Tail | [A330](https://www.aircraft.airbus.com/sites/default/files/2025-12/AC_A330_20251201.pdf#page=164), [A350](https://aircraft.airbus.com/sites/g/files/jlcbta126/files/2025-07/AC_A350_20250715.pdf#page=167) |
| 737-800, 787-9 | Rear of each wingtip | [737 operations manual](https://toulouse747.com/wp-content/uploads/2018/12/Boeing-B737-700-800-900-Operations-Manual.pdf#page=460), [787 simulator manual](https://qualitywingssim.com/files/ultimate_787_collection/docs/QualityWings%20-%20Ultimate%20787%20Collection%20Users%20Manual.pdf#page=36) |
| ERJ145 | Tail boom, assuming the non-XR configuration | [Embraer systems summary](https://www.jettairx.com.br/backup/wp-content/uploads/2015/07/LIGHTING_1_1.pdf#page=14) |
| CRJ1000 | Tail, using the adapted CRJ900 mesh | [NTSB report, figure 27](https://data.ntsb.gov/Docket/Document/docBLOB?FileExtension=pdf&FileName=2-AIR-A+Airplane+Operational+Factors-Human+Performance+Group+Chairman%27s+Factual+Report+v2_Redacted-Rel.pdf&ID=19070415#page=60) |

Service vehicles have two white headlights and two steady red rear lights. The ground projection widens with distance and fades with an approximate inverse-square falloff. The amber roof reflector turns at 75 rpm, within [Toronto Pearson's 60–90 rpm range](https://cdn.torontopearson.com/-/media/project/pearson/content/airport-employees/passes-and-permits/avop/2026/Airport%20Traffic%20Directives%20AVOP%20Requirements%20and%20Administration%202026#page=16). Each vehicle starts at a different phase. The reflected sweep and apparent brightness share the same angle. The beams are rendered on the pavement and do not cast dynamic shadows.
