<script setup lang="ts">
import Feature from 'ol/Feature'
import Point from 'ol/geom/Point'
import TileLayer from 'ol/layer/Tile'
import VectorLayer from 'ol/layer/Vector'
import Map from 'ol/Map'
import { toLonLat, fromLonLat } from 'ol/proj'
import OSM from 'ol/source/OSM'
import TileWMS from 'ol/source/TileWMS'
import VectorSource from 'ol/source/Vector'
import { Circle, Fill, Stroke, Style } from 'ol/style'
import View from 'ol/View'
import { computed, onMounted, onUnmounted, ref } from 'vue'

import { kiel, layerName, loadFeatures, transact, type Dispenser } from './service'

const blank = (): Dispenser => ({ name: '', water_types: 'still', indoor: false, floor: '', lon: 10.14, lat: 54.32 })
const form = ref<Dispenser>(blank())
const rows = ref<Dispenser[]>([])
const filter = ref('all')
const status = ref('Loading map…')
const busy = ref(false)
const ready = ref(false)
const picking = ref(false)
const mapElement = ref<HTMLElement>()
const source = new VectorSource<Feature<Point>>()
const wms = new TileWMS({ url: '/geoserver/water/wms', params: { LAYERS: layerName, TILED: true }, serverType: 'geoserver' })
let map: Map | undefined
const visible = computed(() => rows.value.filter(row => filter.value === 'all' || row.water_types.split(',').includes(filter.value)))
const markers = new VectorLayer({ source, style: feature => feature.get('water_types').split(',').includes(filter.value) || filter.value === 'all' ? new Style({ image: new Circle({ radius: 8, fill: new Fill({ color: '#075985' }), stroke: new Stroke({ color: '#fff', width: 2 }) }) }) : undefined })
function changeFilter (): void { markers.changed() }
async function refresh (): Promise<void> {
	const features = await loadFeatures()
	rows.value = features.map(feature => {
		const [lon, lat] = toLonLat(feature.getGeometry()!.getCoordinates())
		return { id: String(feature.getId()), name: String(feature.get('name')), water_types: String(feature.get('water_types')), indoor: feature.get('indoor') === true, floor: String(feature.get('floor') ?? ''), lon, lat }
	})
	source.clear()
	source.addFeatures(features)
	wms.updateParams({ _refresh: Date.now() })
	ready.value = true
}
function select (row: Dispenser): void {
	form.value = { ...row }
	map?.getView().animate({ center: fromLonLat([row.lon, row.lat]), zoom: 16 })
}
async function save (remove = false): Promise<void> {
	if (busy.value || !ready.value) { return }
	if (remove && (!form.value.id || !window.confirm('Delete this dispenser?'))) { return }
	if (!remove && (!form.value.name.trim() || (form.value.indoor && !form.value.floor.trim()) || !Number.isFinite(form.value.lon) || !Number.isFinite(form.value.lat) || Math.abs(form.value.lon) > 180 || Math.abs(form.value.lat) > 90)) { status.value = 'Enter a name, valid coordinates and an indoor floor if needed.'; return }
	busy.value = true
	try {
		await transact(remove ? 'delete' : form.value.id ? 'update' : 'insert', form.value)
		form.value = blank()
		try { await refresh(); status.value = 'Change saved.' } catch { status.value = 'Change saved, but reload failed. Refresh the page.'; ready.value = false }
	} catch (error) { status.value = error instanceof Error ? error.message : 'Unexpected error' } finally { busy.value = false }
}
onMounted(async () => {
	map = new Map({ target: mapElement.value, layers: [new TileLayer({ source: new OSM() }), new TileLayer({ source: wms, opacity: 0.45 }), markers], view: new View({ center: kiel, zoom: 12 }) })
	map.on('singleclick', event => {
		if (picking.value) { const [lon, lat] = toLonLat(event.coordinate); form.value.lon = Number(lon.toFixed(6)); form.value.lat = Number(lat.toFixed(6)); picking.value = false; status.value = 'Coordinates selected.'; return }
		map?.forEachFeatureAtPixel(event.pixel, feature => { const row = rows.value.find(item => item.id === feature.getId()); if (row) { select(row) } return true })
	})
	try { await refresh(); status.value = 'Dispensers loaded.' } catch { status.value = 'Cannot load GeoServer. Follow the setup guide and reload.' }
})
onUnmounted(() => map?.setTarget(undefined))
</script>

<template>
  <header><h1>Water Dispenser Finder</h1><p>Find and manage drinking water locations in Kiel.</p></header>
  <main>
    <section aria-labelledby="map-title">
      <h2 id="map-title">
        Location map
      </h2>
      <p>Use arrow keys to pan and + or − to zoom. The list below provides an alternative to the map.</p>
      <div
        ref="mapElement"
        class="map"
        tabindex="0"
        aria-label="Interactive water dispenser map"
      />
      <label><input
        v-model="picking"
        type="checkbox"
      > Pick coordinates on the map</label>
      <p role="status">
        {{ status }}
      </p>
      <label for="filter">Water type filter (interactive markers and list)</label>
      <select
        id="filter"
        v-model="filter"
        @change="changeFilter"
      >
        <option value="all">
          All
        </option><option value="still">
          Still
        </option><option value="sparkling">
          Sparkling
        </option>
      </select>
      <ul>
        <li
          v-for="row in visible"
          :key="row.id"
        >
          <button
            type="button"
            @click="select(row)"
          >
            {{ row.name }} — {{ row.water_types }} — {{ row.indoor ? 'Floor ' + row.floor : 'Outdoor' }}
          </button>
        </li>
      </ul>
    </section>
    <section aria-labelledby="form-title">
      <h2 id="form-title">
        {{ form.id ? 'Edit dispenser' : 'Add dispenser' }}
      </h2>
      <form @submit.prevent="save()">
        <label for="name">Name</label><input
          id="name"
          v-model="form.name"
          required
          maxlength="120"
        >
        <label for="water">Available water</label><select
          id="water"
          v-model="form.water_types"
        >
          <option value="still">
            Still
          </option><option value="sparkling">
            Sparkling
          </option><option value="still,sparkling">
            Still and sparkling
          </option>
        </select>
        <label><input
          v-model="form.indoor"
          type="checkbox"
        > Indoor location</label>
        <template v-if="form.indoor">
          <label for="floor">Floor</label><input
            id="floor"
            v-model="form.floor"
            required
            maxlength="20"
          >
        </template>
        <label for="lon">Longitude</label><input
          id="lon"
          v-model.number="form.lon"
          type="number"
          step="any"
          min="-180"
          max="180"
          required
        >
        <label for="lat">Latitude</label><input
          id="lat"
          v-model.number="form.lat"
          type="number"
          step="any"
          min="-90"
          max="90"
          required
        >
        <button
          :disabled="busy || !ready"
          type="submit"
        >
          Save dispenser
        </button>
        <button
          :disabled="busy"
          type="button"
          @click="form = blank()"
        >
          New / clear
        </button>
        <button
          v-if="form.id"
          :disabled="busy || !ready"
          type="button"
          @click="save(true)"
        >
          Delete dispenser
        </button>
      </form>
    </section>
  </main>
  <footer>University GIS demonstration · Sample locations are fictional.</footer>
</template>
