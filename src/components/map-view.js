class MapView extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.boundOnGeoJsonEvent = (event) => this.renderGeoJson(event.detail);
    this.boundOnClearOverlays = () => this.clearExtractOverlays();
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          width: 100%;
          height: 100%;
          position: relative;
        }

        #map {
          width: 100%;
          height: 100%;
          min-height: 100%;
        }

        .credits {
          position: absolute;
          right: 10px;
          bottom: 10px;
          padding: 0.3rem 0.5rem;
          border-radius: 6px;
          font-size: 0.72rem;
          color: #f7f4eb;
          background: rgba(21, 50, 67, 0.82);
          z-index: 2;
        }

        .error {
          position: absolute;
          inset: 0;
          display: none;
          place-items: center;
          text-align: center;
          padding: 1rem;
          background: #fff4ea;
          color: #912f2f;
          font-weight: 600;
          z-index: 3;
        }

        .error.visible {
          display: grid;
        }
      </style>
      <div id="map"></div>
      <div class="credits">© OpenStreetMap contributors</div>
      <div id="error" class="error"></div>
    `;
  }

  async connectedCallback() {
    const mapTarget = this.shadowRoot.getElementById("map");
    const errorTarget = this.shadowRoot.getElementById("error");

    try {
      const maplibregl = window.maplibregl;

      if (!maplibregl) {
        throw new Error("MapLibre global object was not loaded");
      }

      this.map = new maplibregl.Map({
        container: mapTarget,
        style: {
          version: 8,
          sources: {
            osm: {
              type: "raster",
              tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
              tileSize: 256,
              attribution: "© OpenStreetMap contributors"
            }
          },
          layers: [
            {
              id: "osm",
              type: "raster",
              source: "osm"
            }
          ]
        },
        center: [-71.2, 46.8],
        zoom: 10
      });

      this.map.addControl(new maplibregl.NavigationControl(), "top-right");
      this.map.on("load", () => this.publishMapState());
      this.map.on("moveend", () => this.publishMapState());
      window.addEventListener("pwa-carto-display-geojson", this.boundOnGeoJsonEvent);
      window.addEventListener("pwa-carto-clear-map-overlays", this.boundOnClearOverlays);
    } catch (error) {
      console.error("MapLibre init failed", error);
      errorTarget.classList.add("visible");
      errorTarget.textContent = "Echec du chargement MapLibre. Verifie le chargement CDN au premier lancement.";
    }
  }

  disconnectedCallback() {
    window.removeEventListener("pwa-carto-display-geojson", this.boundOnGeoJsonEvent);
    window.removeEventListener("pwa-carto-clear-map-overlays", this.boundOnClearOverlays);
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }

  clearExtractOverlays() {
    if (!this.map) {
      return;
    }

    for (const layerKey of ["polygons", "points"]) {
      const sourceId = `extract-${layerKey}`;
      const fillLayerId = `${sourceId}-fill`;
      const lineLayerId = `${sourceId}-line`;
      const pointLayerId = `${sourceId}-point`;

      if (this.map.getLayer(fillLayerId)) {
        this.map.removeLayer(fillLayerId);
      }
      if (this.map.getLayer(lineLayerId)) {
        this.map.removeLayer(lineLayerId);
      }
      if (this.map.getLayer(pointLayerId)) {
        this.map.removeLayer(pointLayerId);
      }
      if (this.map.getSource(sourceId)) {
        this.map.removeSource(sourceId);
      }
    }
  }

  publishMapState() {
    if (!this.map) {
      return;
    }

    const center = this.map.getCenter();
    window.dispatchEvent(
      new CustomEvent("map-state-changed", {
        detail: {
          center: {
            lng: center.lng,
            lat: center.lat
          },
          zoom: this.map.getZoom()
        }
      })
    );
  }

  renderGeoJson(detail) {
    if (!this.map || !detail || !detail.geojson || !detail.layerKey) {
      return;
    }

    const sourceId = `extract-${detail.layerKey}`;
    const fillLayerId = `${sourceId}-fill`;
    const lineLayerId = `${sourceId}-line`;
    const pointLayerId = `${sourceId}-point`;

    if (this.map.getLayer(fillLayerId)) {
      this.map.removeLayer(fillLayerId);
    }
    if (this.map.getLayer(lineLayerId)) {
      this.map.removeLayer(lineLayerId);
    }
    if (this.map.getLayer(pointLayerId)) {
      this.map.removeLayer(pointLayerId);
    }
    if (this.map.getSource(sourceId)) {
      this.map.removeSource(sourceId);
    }

    this.map.addSource(sourceId, {
      type: "geojson",
      data: detail.geojson
    });

    this.map.addLayer({
      id: fillLayerId,
      type: "fill",
      source: sourceId,
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: {
        "fill-color": detail.color || "#ff8c42",
        "fill-opacity": 0.25
      }
    });

    this.map.addLayer({
      id: lineLayerId,
      type: "line",
      source: sourceId,
      filter: [
        "any",
        ["==", ["geometry-type"], "Polygon"],
        ["==", ["geometry-type"], "LineString"],
        ["==", ["geometry-type"], "MultiLineString"]
      ],
      paint: {
        "line-color": detail.color || "#ff8c42",
        "line-width": 1.5
      }
    });

    this.map.addLayer({
      id: pointLayerId,
      type: "circle",
      source: sourceId,
      filter: [
        "any",
        ["==", ["geometry-type"], "Point"],
        ["==", ["geometry-type"], "MultiPoint"]
      ],
      paint: {
        "circle-color": detail.color || "#1f78b4",
        "circle-radius": 4,
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 1
      }
    });

    const bounds = new window.maplibregl.LngLatBounds();
    for (const feature of detail.geojson.features || []) {
      const geometry = feature.geometry;
      if (!geometry) {
        continue;
      }
      this.extendBounds(bounds, geometry.coordinates);
    }

    if (!bounds.isEmpty()) {
      this.map.fitBounds(bounds, { padding: 30, maxZoom: 18, duration: 450 });
    }
  }

  extendBounds(bounds, coordinates) {
    if (!Array.isArray(coordinates)) {
      return;
    }

    if (coordinates.length >= 2 && typeof coordinates[0] === "number" && typeof coordinates[1] === "number") {
      bounds.extend([coordinates[0], coordinates[1]]);
      return;
    }

    for (const c of coordinates) {
      this.extendBounds(bounds, c);
    }
  }
}

customElements.define("map-view", MapView);
