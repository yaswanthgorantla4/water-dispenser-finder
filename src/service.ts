import Feature from 'ol/Feature'
import GeoJSON from 'ol/format/GeoJSON'
import GML2 from 'ol/format/GML2'
import WFS from 'ol/format/WFS'
import Point from 'ol/geom/Point'
import { fromLonLat } from 'ol/proj'

export interface Dispenser {
	id?: string;
	name: string;
	water_types: string;
	indoor: boolean;
	floor: string;
	lon: number;
	lat: number;
}
export const endpoint = '/geoserver/water/wfs'
export const layerName = 'water:dispensers'
export async function loadFeatures (): Promise<Feature<Point>[]> {
	const params = new URLSearchParams({ service: 'WFS', version: '1.0.0', request: 'GetFeature', typeName: layerName, outputFormat: 'application/json', srsName: 'EPSG:4326' })
	const response = await fetch(`${endpoint}?${params}`)
	if (!response.ok) { throw new Error('Unable to load dispensers') }
	const features = new GeoJSON().readFeatures(await response.json(), { dataProjection: 'EPSG:4326', featureProjection: 'EPSG:3857' })
	return features.filter((feature): feature is Feature<Point> => feature.getGeometry() instanceof Point)
}
export async function transact (action: 'insert' | 'update' | 'delete', data: Dispenser): Promise<void> {
	const feature = new Feature<Point>()
	feature.setGeometryName('geom')
	feature.setGeometry(new Point([data.lon, data.lat]))
	feature.setProperties({ name: data.name, water_types: data.water_types, indoor: data.indoor, floor: data.indoor ? data.floor : '' })
	if (data.id) { feature.setId(data.id) }

	const node = new WFS({
		version: '1.0.0',
		gmlFormat: new GML2(),
	}).writeTransaction(
		action === 'insert' ? [feature] : [],
		action === 'update' ? [feature] : [],
		action === 'delete' ? [feature] : [],
		{
			featureNS: 'https://example.org/water',
			featurePrefix: 'water',
			featureType: 'dispensers',
			srsName: 'CRS:84',
			version: '1.0.0',
			nativeElements: [],
		},
	)

	const response = await fetch(endpoint, {
		method: 'POST',
		headers: new Headers([
			['Content-Type', 'text/xml'],
		]),
		body: new XMLSerializer().serializeToString(node),
	})
	const xml = new DOMParser().parseFromString(await response.text(), 'application/xml')
	if (!response.ok || xml.getElementsByTagNameNS('*', 'ServiceException').length || xml.getElementsByTagNameNS('*', 'Exception').length || !xml.getElementsByTagNameNS('*', 'SUCCESS').length) { throw new Error('GeoServer rejected the transaction. Check WFS settings and permissions.') }
}
export const kiel = fromLonLat([10.14, 54.32])
