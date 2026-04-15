const BASE_SERVICE_URL = "https://services1.arcgis.com/4GCvRJNX6LNyFVQ0/ArcGIS/rest/services/CI_MatriceGraphique/FeatureServer";

export const LAYER_CONFIG = {
  polygons: {
    id: 18,
    label: "Unites d evaluation (polygones)",
    maxWindowMeters: 200,
    color: "#ff8c42"
  },
  points: {
    id: 17,
    label: "Unites d evaluation (points)",
    maxWindowMeters: 1000,
    color: "#1f78b4"
  }
};

function layerUrl(layerId) {
  return `${BASE_SERVICE_URL}/${layerId}`;
}

function isNumber(value) {
  return Number.isFinite(value) && !Number.isNaN(value);
}

export function metersToEnvelope4326(center, windowMeters) {
  const lat = center.lat;
  const lng = center.lng;

  const half = windowMeters / 2;
  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * Math.cos((lat * Math.PI) / 180);

  const dLat = half / metersPerDegLat;
  const dLng = half / Math.max(metersPerDegLng, 1e-6);

  return {
    xmin: lng - dLng,
    ymin: lat - dLat,
    xmax: lng + dLng,
    ymax: lat + dLat,
    spatialReference: { wkid: 4326 }
  };
}

function isInsideEnvelope(point, envelope) {
  return (
    point.lng >= envelope.xmin &&
    point.lng <= envelope.xmax &&
    point.lat >= envelope.ymin &&
    point.lat <= envelope.ymax
  );
}

let cachedCityExtent = null;

export async function getCityExtentWgs84() {
  if (cachedCityExtent) {
    return cachedCityExtent;
  }

  const params = new URLSearchParams({
    where: "1=1",
    returnExtentOnly: "true",
    outSR: "4326",
    f: "json"
  });

  const response = await fetch(`${layerUrl(LAYER_CONFIG.polygons.id)}/query?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`Erreur HTTP ${response.status} pendant la lecture de l emprise ville.`);
  }

  const json = await response.json();
  if (!json.extent) {
    throw new Error("Aucune emprise retournee par le service ArcGIS.");
  }

  const extent = json.extent;
  const required = [extent.xmin, extent.ymin, extent.xmax, extent.ymax];
  if (!required.every((v) => isNumber(v))) {
    throw new Error("Emprise ArcGIS invalide.");
  }

  cachedCityExtent = extent;
  return extent;
}

export async function queryLayerGeoJson(layerKey, center) {
  const cfg = LAYER_CONFIG[layerKey];
  if (!cfg) {
    throw new Error(`Couche inconnue: ${layerKey}`);
  }

  const cityExtent = await getCityExtentWgs84();
  if (!isInsideEnvelope(center, cityExtent)) {
    throw new Error("Le centre de carte est hors de l emprise de la Ville de Quebec.");
  }

  const envelope = metersToEnvelope4326(center, cfg.maxWindowMeters);

  const params = new URLSearchParams({
    f: "geojson",
    geometryType: "esriGeometryEnvelope",
    spatialRel: "esriSpatialRelIntersects",
    inSR: "4326",
    outSR: "4326",
    outFields: "*",
    returnGeometry: "true",
    geometry: JSON.stringify(envelope)
  });

  const response = await fetch(`${layerUrl(cfg.id)}/query?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`Erreur HTTP ${response.status} pour la couche ${cfg.id}.`);
  }

  const geojson = await response.json();
  if (!geojson || geojson.type !== "FeatureCollection") {
    throw new Error("Reponse GeoJSON invalide.");
  }

  return {
    layerKey,
    config: cfg,
    center,
    envelope,
    geojson,
    featureCount: Array.isArray(geojson.features) ? geojson.features.length : 0
  };
}
