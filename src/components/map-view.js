class MapView extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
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
    } catch (error) {
      console.error("MapLibre init failed", error);
      errorTarget.classList.add("visible");
      errorTarget.textContent = "Echec du chargement MapLibre. Verifie le chargement CDN au premier lancement.";
    }
  }

  disconnectedCallback() {
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }
}

customElements.define("map-view", MapView);
