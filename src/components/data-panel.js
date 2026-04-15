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
  </style>
  <h2>Donnees locales</h2>

  <div class="card">
    <h3>Etat du projet</h3>
    <p>Cette section evoluera vers la gestion de datasets GeoParquet en local.</p>
    <p>Etape actuelle: test de pre-requis navigateur et HTTPS.</p>
  </div>

  <div class="card">
    <h3>Smoke test DuckDB-WASM</h3>
    <p>Lance un test minimal pour verifier le chargement WASM en contexte securise.</p>
    <button id="duckdbTestBtn" type="button">Tester DuckDB-WASM</button>
    <div id="result">Aucun test execute.</div>
  </div>
`;

class DataPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.appendChild(template.content.cloneNode(true));
  }

  connectedCallback() {
    this.shadowRoot.getElementById("duckdbTestBtn").addEventListener("click", () => this.runDuckDbTest());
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
      const assetBaseUrl = new URL("/vendor/duckdb/", window.location.href).toString();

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
}

customElements.define("data-panel", DataPanel);
