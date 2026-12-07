# Water Dispenser Finder

An interactive web GIS for locating and managing drinking water dispensers in Kiel, Germany. It was built for the course *Geographical Web Applications* (M.Sc. Computer Science, HAW Kiel, Winter Semester 2026/27).

The client is written in **Vue 3 + TypeScript** and uses **OpenLayers 10**. Dispenser data lives in **PostgreSQL/PostGIS** and is published through **GeoServer** as **WMS**, **WFS** and **WFS-T**, so dispensers can be created, edited and deleted directly from the browser.

> **Data note:** the database contains two *demonstration* records. They are not verified real-world drinking water locations.

![Water Dispenser Finder](docs/screenshots/ui_filter.png)

## Project documents

- [Presentation slides (PDF)](docs/Water_Dispenser_Finder_Presentation.pdf)
- [Technical report (PDF)](docs/Water_Dispenser_Finder_Technical_Report.pdf)

## Features

- OpenStreetMap background map with OpenLayers; dispenser markers; zoom, pan and keyboard map interaction
- WMS overlay of the published GeoServer layer (`water:dispensers`) and WFS features (GeoJSON) for markers, list and form
- Dispenser attributes: name, available water (still, sparkling, or both), indoor/outdoor, floor (indoor only), longitude, latitude
- Filter markers and list by water type
- Accessible dispenser list as an alternative to the map
- **Add**, **edit** and **delete** dispensers through WFS transactions (WFS-T)
- Pick coordinates by clicking the map, or type them
- Status messages for loading and transaction results
- Responsive layout (desktop and mobile)

Not implemented: search by name, favourites, directions, geolocation. See [Limitations](#limitations).

## Technology stack

| Technology | Purpose |
|---|---|
| Vue 3.5, TypeScript 5.9 (strict) | Reactive, type-safe frontend |
| Vite 6.4 | Dev server, production build, GeoServer proxy |
| OpenLayers 10 | Map, TileWMS, vector layer, WFS/GeoJSON/GML2 formats |
| OpenStreetMap | Background tiles |
| GeoServer 2.27.2 | WMS, WFS, WFS-T |
| PostgreSQL 16 + PostGIS 3.4 | Spatial database |
| Docker + Compose | Database and GeoServer containers |
| ESLint 9.39 + `@dataport/eslint-config-geodev` 1.1.0 | Shared code standards |
| Chrome Lighthouse | Automated accessibility audit |

## Architecture

![Architecture](docs/diagrams/architecture.png)

`Browser (Vue + OpenLayers) → Vite proxy (/geoserver) → GeoServer → PostgreSQL/PostGIS`. OpenStreetMap tiles are loaded directly from the external tile service. The proxy makes GeoServer requests same-origin during development and preview, so no CORS configuration is needed.

| Service | Request | Use in the app |
|---|---|---|
| WMS | `GetMap` (PNG tiles) | Semi-transparent overlay of `water:dispensers` |
| WFS 1.0.0 | `GetFeature` (GeoJSON, EPSG:4326) | Markers, list, filter, edit form |
| WFS-T 1.0.0 | `Transaction` (XML, GML2, `CRS:84`) | Insert, update, delete |

More detail: [read flow](docs/diagrams/read-flow.png) and [transaction lifecycle](docs/diagrams/wfs-t-transaction.png).

## Prerequisites

- Docker Desktop (Linux containers) or Docker Engine with Compose
- Node.js 22 LTS or newer and npm
- Git
- A modern browser (developed with Google Chrome)

Developed and tested on Windows with PowerShell, Docker Desktop and Visual Studio Code.

## Installation and execution

### 1. Clone the repository and start the backend

```powershell
git clone https://github.com/yaswanthgorantla4/water-dispenser-finder.git
cd water-dispenser-finder
docker compose up -d
docker compose ps
```

This starts two containers:

| Service | Image | Port | Volume |
|---|---|---|---|
| `db` | `postgis/postgis:16-3.4` | 5432 (internal) | `dbdata` |
| `geoserver` | `docker.osgeo.org/geoserver:2.27.2` | host `127.0.0.1:8090` → container 8080 | `geodata` |

`init.sql` runs on the **first** database start: it creates the PostGIS extension, the `dispensers` table (with a `CHECK` constraint for indoor/floor and a GiST index) and two demo records. GeoServer's first start can take a few minutes; check `docker compose logs geoserver` if needed.

### 2. Configure GeoServer (once)

The configuration is stored in the `geodata` volume. For a fresh installation, open <http://localhost:8090/geoserver> and:

1. Sign in with the initial GeoServer credentials (typically `admin` / `geoserver`) and **change the password**.
2. **Workspaces → Add**: name `water`, namespace URI `https://example.org/water`.
3. **Stores → Add new Store → PostGIS**: workspace `water`, store name `waterdb`, host `db`, port `5432`, database `water`, schema `public`, user `water`, password `localwater` (local demo credentials from `compose.yaml`). Leave *Expose primary keys* unchecked.
4. **Publish** the table `dispensers`: native and declared CRS `EPSG:4326`; click *Compute from data* for the native bounding box and *Compute from native bounds* for the lat/lon bounding box. Save.
5. **Services → WFS**: set the service level to *Transactional* (or Complete).
6. **Security → Data**: allow the local anonymous user to read and write `water:dispensers` (needed for WFS-T in this demo). Keep this instance local; never expose anonymous editing to the internet.
7. Check that WMS is enabled. Under **Security ? Services**, check the WFS Transaction rule as well as the layer's write rule. Keep any local demonstration rule scoped to this layer and keep GeoServer bound to loopback.
8. Test: <http://localhost:8090/geoserver/water/wfs?service=WFS&version=1.0.0&request=GetFeature&typeName=water:dispensers&outputFormat=application/json&srsName=EPSG:4326> should return the demo features as GeoJSON.

![GeoServer WMS preview](docs/screenshots/wms_preview.png)

### 3. Run the frontend

```powershell
npm ci
npm run dev        # http://localhost:5173
```

Production build and preview:

```powershell
npm run build      # vue-tsc --noEmit && vite build
npx vite preview   # http://localhost:4173
```

Both Vite modes proxy `/geoserver` to `http://127.0.0.1:8090` (see `vite.config.ts`).

### 4. Quality checks

```powershell
npm run lint       # ESLint with @dataport/eslint-config-geodev
npm run build      # type check and production build
```

### Inspect the database

```powershell
docker compose exec db psql -U water -d water -c "SELECT id, name, water_types, indoor, floor, ST_AsText(geom) FROM dispensers;"
docker compose exec db psql -U water -d water -c "SELECT id, name, ST_X(geom) AS longitude, ST_Y(geom) AS latitude FROM dispensers;"
```

### Stop the containers

```powershell
docker compose stop        # stop, keep data and configuration
```

## Usage

Select a dispenser in the list or on the map to edit it; the form shows the record and the map zooms to it. To add one, click **New / clear**, enter name, water type, indoor/floor and coordinates (type them, or tick *Pick coordinates on the map* and click the map), then **Save dispenser**. **Delete dispenser** removes the selected record after confirmation. The list is reloaded from GeoServer after every change.

| | |
|---|---|
| ![Edit mode](docs/screenshots/ui_edit.png) | ![Coordinate picking](docs/screenshots/ui_pick.png) |

## Database

| Column | Type | Description |
|---|---|---|
| `id` | `serial` PK | Generated identifier |
| `name` | `varchar(120)` | Name |
| `water_types` | `varchar(80)` | `still`, `sparkling` or `still,sparkling` |
| `indoor` | `boolean` | Indoor or outdoor |
| `floor` | `varchar(20)` | Floor (indoor only; enforced by a `CHECK`) |
| `geom` | `geometry(Point,4326)` | X = longitude, Y = latitude |

![Database rows](docs/screenshots/psql_rows.png)

## Coordinate reference systems

`EPSG:4326` (WGS 84, degrees) is used for stored data and `GetFeature`. `EPSG:3857` (Web Mercator) is used only for display in OpenLayers. WFS-T geometry is serialised as **GML2 with `srsName: 'CRS:84'`** (always longitude, latitude); this fixed an early problem where inserted points had longitude and latitude swapped.

## Testing results

Historical results reported by the author for the original application:

| Test | Result |
|---|---|
| Docker, PostgreSQL/PostGIS, GeoServer | Passed |
| WMS and WFS integration | Passed |
| WFS-T insert, update, delete (verified with `psql`) | Passed |
| Coordinate accuracy | Passed |
| TypeScript compilation (`vue-tsc`) | Passed |
| ESLint | 0 errors, 0 warnings |
| Production build | 244 modules, 2.71 s |
| Keyboard navigation, screen reader, responsive layout | Passed (manual, by the author) |

On 7 December 2026, GeoServer returned a PNG for WMS GetMap and GeoJSON for WFS GetFeature. The same application's WFS-T insert received a GeoServer read-only-layer exception. The existing features were verified unchanged.

![Lint and build](docs/screenshots/lint_build.png)

## Accessibility

- Semantic landmarks, labelled form controls, `role="status"` feedback, visible focus indicators
- Focusable map with arrow-key panning and `+` / `−` zoom; list and coordinate fields as alternatives to the map
- Lighthouse accessibility: **96 → 100** on desktop after enlarging the OpenLayers zoom buttons to 44 × 44 px with 8 px spacing; **100** on mobile

![Lighthouse desktop](docs/screenshots/lh_desktop.png)

> Lighthouse checks only a subset of WCAG criteria. A score of 100 is not proof of full WCAG compliance; keyboard and screen reader behaviour were tested manually.

## Project structure

```text
water-dispenser-finder/
├── src/
│   ├── App.vue        # map, list, filter, form, interaction logic
│   ├── service.ts     # WFS GetFeature and WFS-T transactions
│   ├── main.ts        # Vue application entry point
│   ├── style.css      # layout, responsive rules, accessibility styling
│   └── env.d.ts       # typed *.vue module declaration
├── compose.yaml       # PostGIS and GeoServer containers
├── init.sql           # schema, constraint, spatial index, demo data
├── vite.config.ts     # Vite config and /geoserver proxy
├── eslint.config.js   # Dataport ESLint configuration
├── tsconfig.json
├── package.json
├── index.html
└── README.md
```

## Limitations

- Only two demonstration records; no verified real-world dataset.
- No authentication or authorisation. GeoServer allows anonymous editing in this setup, so run it **locally only**. A public deployment needs a secured reverse proxy, authentication and hardened GeoServer rules.
- The application is not publicly hosted. Publishing the source code is different from deploying GeoServer and PostGIS.
- GeoServer must be configured manually once; provisioning is not automated.
- Coordinates in the form can show floating-point noise (for example `54.31999999999999`) because of the Web Mercator round trip.
- No automated tests beyond type check, lint and build.

## Future work

Import verified drinking water locations, search by name, advanced filtering, custom markers, geolocation, walking directions, favourites, authentication, automated backend provisioning, integration tests and secure public deployment.

## Author

**Yaswanth Gorantla**, M.Sc. Computer Science, HAW Kiel

**Matriculation number:** 955313

Course: Geographical Web Applications, Winter Semester 2026/27

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
