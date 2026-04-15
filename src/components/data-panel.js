import { LAYER_CONFIG, queryLayerGeoJson } from "../services/arcgis-service.js";
import {
  clearPhotos,
  clearAllLocalData,
  getBestExtractForCenter,
  getLatestExtract,
  getLatestPhotos,
  saveExtract,
  savePhoto
} from "../services/local-cache.js";

const template = document.createElement("template");
template.innerHTML = `
  <style>
    :host {
      display: block;
      padding: 1rem;
      overflow: auto;
      height: 100%;
    }

    h2 {
      margin: 0 0 0.8rem;
      font-size: 1rem;
      color: #153243;
    }

    .card {
      border: 1px solid rgba(21, 50, 67, 0.2);
      border-radius: 10px;
      padding: 0.8rem;
      margin-bottom: 0.8rem;
      background: #ffffff;
    }

    .card h3 {
      margin: 0 0 0.45rem;
      font-size: 0.92rem;
    }

    p {
      margin: 0.3rem 0;
      font-size: 0.86rem;
      line-height: 1.35;
    }

    button {
      margin-top: 0.4rem;
      margin-right: 0.35rem;
      border: 0;
      border-radius: 8px;
      padding: 0.55rem 0.75rem;
      color: #f2efe8;
      background: #153243;
      cursor: pointer;
    }

    button:hover {
      background: #2e5e4e;
    }

    #result {
      margin-top: 0.5rem;
      font-family: Consolas, monospace;
      font-size: 0.8rem;
      color: #334;
      white-space: pre-wrap;
    }

    .muted {
      color: #5f656e;
      font-size: 0.78rem;
    }

    #mapState {
      font-family: Consolas, monospace;
      font-size: 0.8rem;
      color: #1f2d3a;
      margin-top: 0.35rem;
      word-break: break-word;
    }

    #photoResult {
      margin-top: 0.5rem;
      font-size: 0.82rem;
      color: #2b3947;
    }

    .photo-grid {
      margin-top: 0.6rem;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(86px, 1fr));
      gap: 0.45rem;
    }

    .photo-item {
      border: 1px solid rgba(21, 50, 67, 0.2);
      border-radius: 8px;
      overflow: hidden;
      background: #f6f8fa;
    }

    .photo-item img {
      width: 100%;
      height: 82px;
      object-fit: cover;
      display: block;
    }

    .photo-meta {
      padding: 0.3rem 0.35rem;
      font-size: 0.68rem;
      color: #405060;
      line-height: 1.25;
      word-break: break-word;
    }

    #cameraInput {
      display: none;
    }
  </style>
  <h2>Donnees locales</h2>

  <div class="card">
    <h3>Etat du projet</h3>
    <p>Extraction ArcGIS REST en GeoJSON + cache local IndexedDB.</p>
    <p class="muted">Regle active: couche 18 limitee a 200 x 200 m; couche 17 limitee a 1000 x 1000 m.</p>
    <p class="muted">Mode hors ligne: extraire une fois, puis charger depuis cache points/polygones lorsque le reseau est coupe.</p>
    <div id="mapState">Centre carte: en attente...</div>
  </div>

  <div class="card">
    <h3>Extraction ArcGIS (Ville de Quebec)</h3>
    <p>Le centre de la carte doit rester dans l emprise de la ville.</p>
    <button id="extractPolygonsBtn" type="button">Extraire polygones 200 m</button>
    <button id="extractPointsBtn" type="button">Extraire points 1000 m</button>
    <button id="loadPolygonsCacheBtn" type="button">Charger cache polygones</button>
    <button id="loadPointsCacheBtn" type="button">Charger cache points</button>
    <button id="clearCacheBtn" type="button">Clear cache</button>
    <div id="extractResult">Aucune extraction executee.</div>
  </div>

  <div class="card">
    <h3>Smoke test DuckDB-WASM</h3>
    <p>Lance un test minimal pour verifier le chargement WASM en contexte securise.</p>
    <button id="duckdbTestBtn" type="button">Tester DuckDB-WASM</button>
    <div id="result">Aucun test execute.</div>
  </div>

  <div class="card">
    <h3>Capture photo locale</h3>
    <p>Capture une photo (ou choisis un fichier image), puis relis-la depuis le cache local.</p>
    <input id="cameraInput" type="file" accept="image/*" capture="environment" />
    <button id="takePhotoBtn" type="button">Prendre photo</button>
    <button id="showCachedPhotosBtn" type="button">Montrer photos cache</button>
    <button id="deletePhotosBtn" type="button">Supprimer photos</button>
    <div id="photoResult">Aucune photo en cache affichee.</div>
    <div id="photoGrid" class="photo-grid"></div>
  </div>
`;

class DataPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.appendChild(template.content.cloneNode(true));
    this.currentCenter = null;
    this.isOnline = navigator.onLine;
    this.lastAutoLoadedIdByLayer = {
      polygons: null,
      points: null
    };
    this.onMapStateChanged = (event) => {
      this.currentCenter = event.detail?.center || null;
      const stateTarget = this.shadowRoot.getElementById("mapState");
      if (!this.currentCenter) {
        stateTarget.textContent = "Centre carte: en attente...";
        return;
      }

      stateTarget.textContent = `Centre carte: ${this.currentCenter.lng.toFixed(6)}, ${this.currentCenter.lat.toFixed(6)}`;

      if (!this.isOnline) {
        this.autoLoadCachedDataForCurrentCenter();
      }
    };

    this.onNetworkState = (event) => {
      this.isOnline = Boolean(event.detail?.online);
      if (!this.isOnline) {
        this.autoLoadCachedDataForCurrentCenter();
      }
    };

    this.photoObjectUrls = [];
  }

  connectedCallback() {
    this.shadowRoot.getElementById("duckdbTestBtn").addEventListener("click", () => this.runDuckDbTest());
    this.shadowRoot
      .getElementById("extractPolygonsBtn")
      .addEventListener("click", () => this.extractLayer("polygons"));
    this.shadowRoot
      .getElementById("extractPointsBtn")
      .addEventListener("click", () => this.extractLayer("points"));
    this.shadowRoot
      .getElementById("loadPolygonsCacheBtn")
      .addEventListener("click", () => this.loadLayerFromCache("polygons"));
    this.shadowRoot
      .getElementById("loadPointsCacheBtn")
      .addEventListener("click", () => this.loadLayerFromCache("points"));
    this.shadowRoot
      .getElementById("clearCacheBtn")
      .addEventListener("click", () => this.clearAllCaches());
    this.shadowRoot
      .getElementById("takePhotoBtn")
      .addEventListener("click", () => this.shadowRoot.getElementById("cameraInput").click());
    this.shadowRoot
      .getElementById("showCachedPhotosBtn")
      .addEventListener("click", () => this.showCachedPhotos());
    this.shadowRoot
      .getElementById("deletePhotosBtn")
      .addEventListener("click", () => this.deleteCachedPhotos());
    this.shadowRoot.getElementById("cameraInput").addEventListener("change", (event) => this.onPhotoSelected(event));

    window.addEventListener("map-state-changed", this.onMapStateChanged);
    window.addEventListener("pwa-network-state", this.onNetworkState);

    if (!this.isOnline) {
      this.autoLoadCachedDataForCurrentCenter();
    }
  }

  disconnectedCallback() {
    window.removeEventListener("map-state-changed", this.onMapStateChanged);
    window.removeEventListener("pwa-network-state", this.onNetworkState);
    this.revokePhotoUrls();
  }

  setExtractStatus(message) {
    this.shadowRoot.getElementById("extractResult").textContent = message;
  }

  dispatchGeoJsonToMap(layerKey, geojson, metaLabel) {
    window.dispatchEvent(
      new CustomEvent("pwa-carto-display-geojson", {
        detail: {
          layerKey,
          geojson,
          color: LAYER_CONFIG[layerKey].color,
          metaLabel
        }
      })
    );
  }

  async extractLayer(layerKey) {
    try {
      if (!this.currentCenter) {
        this.setExtractStatus("Le centre de carte est indisponible. Deplace la carte puis reessaie.");
        return;
      }

      const cfg = LAYER_CONFIG[layerKey];
      this.setExtractStatus(`Extraction en cours: ${cfg.label}...`);
      const result = await queryLayerGeoJson(layerKey, this.currentCenter);

      const saved = await saveExtract({
        layerKey,
        center: result.center,
        envelope: result.envelope,
        featureCount: result.featureCount,
        geojson: result.geojson
      });

      this.dispatchGeoJsonToMap(
        layerKey,
        result.geojson,
        `${cfg.label} extrait (${result.featureCount} features) et stocke localement`
      );

      this.setExtractStatus(
        `OK ${cfg.label}: ${result.featureCount} features. Cache local id=${saved.id}.`
      );
    } catch (error) {
      this.setExtractStatus(`Extraction echouee: ${error.message}`);
      console.error(error);
    }
  }

  async loadLayerFromCache(layerKey) {
    try {
      const latest = await getLatestExtract(layerKey);
      if (!latest) {
        this.setExtractStatus(`Aucun cache local trouve pour ${LAYER_CONFIG[layerKey].label}.`);
        return;
      }

      this.dispatchGeoJsonToMap(
        layerKey,
        latest.geojson,
        `${LAYER_CONFIG[layerKey].label} charge depuis cache local (${latest.featureCount} features)`
      );

      this.setExtractStatus(
        `Cache charge (${layerKey}): ${latest.featureCount} features, extrait le ${new Date(latest.createdAt).toLocaleString()}.`
      );
    } catch (error) {
      this.setExtractStatus(`Lecture cache echouee: ${error.message}`);
      console.error(error);
    }
  }

  async autoLoadCachedDataForCurrentCenter() {
    if (!this.currentCenter) {
      return;
    }

    for (const layerKey of ["polygons", "points"]) {
      try {
        const best = await getBestExtractForCenter(layerKey, this.currentCenter);
        if (!best) {
          continue;
        }

        if (this.lastAutoLoadedIdByLayer[layerKey] === best.id) {
          continue;
        }

        this.dispatchGeoJsonToMap(
          layerKey,
          best.geojson,
          `${LAYER_CONFIG[layerKey].label} auto-charge depuis cache local (${best.featureCount} features)`
        );
        this.lastAutoLoadedIdByLayer[layerKey] = best.id;
        this.setExtractStatus(
          `Mode hors ligne: ${LAYER_CONFIG[layerKey].label} charge automatiquement depuis cache (${best.featureCount} features).`
        );
      } catch (error) {
        console.error(error);
      }
    }
  }

  async runDuckDbTest() {
    const out = this.shadowRoot.getElementById("result");

    try {
      if (!window.isSecureContext) {
        out.textContent = "Contexte non securise: utiliser https://localhost pour valider DuckDB-WASM.";
        return;
      }

      out.textContent = "Test en cours...";
      const duckdb = await import("https://esm.sh/@duckdb/duckdb-wasm@1.29.0");
      const assetBaseUrl = new URL("./vendor/duckdb/", document.baseURI).toString();

      const localBundles = {
        mvp: {
          mainModule: `${assetBaseUrl}duckdb-mvp.wasm`,
          mainWorker: `${assetBaseUrl}duckdb-browser-mvp.worker.js`
        },
        eh: {
          mainModule: `${assetBaseUrl}duckdb-eh.wasm`,
          mainWorker: `${assetBaseUrl}duckdb-browser-eh.worker.js`
        }
      };
      const bundle = await duckdb.selectBundle(localBundles);
      const worker = new Worker(bundle.mainWorker);
      const logger = new duckdb.ConsoleLogger();
      const db = new duckdb.AsyncDuckDB(logger, worker);

      await db.instantiate(bundle.mainModule);
      const conn = await db.connect();
      const rows = await conn.query("SELECT 1 AS ok, 'duckdb-wasm-ready' AS message");
      out.textContent = rows.toString();

      await conn.close();
      await db.terminate();
      worker.terminate();
    } catch (error) {
      out.textContent = `Echec test DuckDB-WASM: ${error.message}`;
      console.error(error);
    }
  }

  async clearAllCaches() {
    try {
      this.setExtractStatus("Purge du cache en cours...");

      await clearAllLocalData();

      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }

      this.lastAutoLoadedIdByLayer = {
        polygons: null,
        points: null
      };

      window.dispatchEvent(new CustomEvent("pwa-carto-clear-map-overlays"));

      this.revokePhotoUrls();
      this.shadowRoot.getElementById("photoGrid").innerHTML = "";
      this.shadowRoot.getElementById("photoResult").textContent = "Photos locales purgees.";

      this.setExtractStatus("Cache purge: IndexedDB + Cache Storage + couches extraites retirees.");
    } catch (error) {
      this.setExtractStatus(`Echec clear cache: ${error.message}`);
      console.error(error);
    }
  }

  revokePhotoUrls() {
    for (const url of this.photoObjectUrls) {
      URL.revokeObjectURL(url);
    }
    this.photoObjectUrls = [];
  }

  async onPhotoSelected(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    try {
      const saved = await savePhoto(file, {
        source: "camera-or-file"
      });
      this.shadowRoot.getElementById("photoResult").textContent =
        `Photo sauvegardee en cache local (${Math.round(saved.size / 1024)} KB).`;
      await this.showCachedPhotos();
    } catch (error) {
      this.shadowRoot.getElementById("photoResult").textContent = `Echec sauvegarde photo: ${error.message}`;
      console.error(error);
    }
  }

  async showCachedPhotos() {
    try {
      const photos = await getLatestPhotos(12);
      const grid = this.shadowRoot.getElementById("photoGrid");
      grid.innerHTML = "";
      this.revokePhotoUrls();

      if (!photos.length) {
        this.shadowRoot.getElementById("photoResult").textContent = "Aucune photo locale trouvee.";
        return;
      }

      for (const p of photos) {
        const item = document.createElement("div");
        item.className = "photo-item";

        const img = document.createElement("img");
        const objectUrl = URL.createObjectURL(p.blob);
        this.photoObjectUrls.push(objectUrl);
        img.src = objectUrl;
        img.alt = `Photo ${p.id}`;

        const meta = document.createElement("div");
        meta.className = "photo-meta";
        meta.textContent = `${new Date(p.createdAt).toLocaleString()}\n${Math.round((p.size || 0) / 1024)} KB`;

        item.appendChild(img);
        item.appendChild(meta);
        grid.appendChild(item);
      }

      this.shadowRoot.getElementById("photoResult").textContent = `${photos.length} photo(s) chargee(s) depuis le cache local.`;
    } catch (error) {
      this.shadowRoot.getElementById("photoResult").textContent = `Echec lecture photos cache: ${error.message}`;
      console.error(error);
    }
  }

  async deleteCachedPhotos() {
    try {
      await clearPhotos();
      this.revokePhotoUrls();
      this.shadowRoot.getElementById("photoGrid").innerHTML = "";
      this.shadowRoot.getElementById("photoResult").textContent = "Photos supprimees du cache local.";
    } catch (error) {
      this.shadowRoot.getElementById("photoResult").textContent = `Echec suppression photos: ${error.message}`;
      console.error(error);
    }
  }
}

customElements.define("data-panel", DataPanel);
