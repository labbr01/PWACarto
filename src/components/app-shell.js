import "./map-view.js";
import "./data-panel.js";

const template = document.createElement("template");
template.innerHTML = `
  <style>
    :host {
      display: grid;
      grid-template-rows: auto minmax(0, 1fr);
      width: 100%;
      height: 100%;
      min-height: 100dvh;
    }

    header {
      padding: 0.9rem 1rem;
      border-bottom: 1px solid rgba(21, 50, 67, 0.2);
      background: linear-gradient(90deg, #153243 0%, #2e5e4e 100%);
      color: #f7f4eb;
    }

    h1 {
      margin: 0;
      font-size: 1.1rem;
      font-weight: 700;
      letter-spacing: 0.02em;
    }

    p {
      margin: 0.2rem 0 0;
      font-size: 0.85rem;
      opacity: 0.9;
    }

    main {
      display: grid;
      grid-template-columns: minmax(260px, 360px) 1fr;
      min-height: 0;
      height: 100%;
      overflow: hidden;
    }

    data-panel {
      border-right: 1px solid rgba(27, 30, 35, 0.15);
      background: #fff9ed;
      min-height: 0;
    }

    map-view {
      min-height: 0;
      overflow: hidden;
    }

    @media (max-width: 900px) {
      main {
        grid-template-columns: 1fr;
        grid-template-rows: 300px 1fr;
      }

      data-panel {
        border-right: 0;
        border-top: 1px solid rgba(27, 30, 35, 0.15);
      }
    }
  </style>
  <header>
    <h1>PWA Carto - Formation</h1>
    <p>MapLibre + GeoParquet local + Web Components</p>
  </header>
  <main>
    <data-panel></data-panel>
    <map-view></map-view>
  </main>
`;

class AppShell extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.appendChild(template.content.cloneNode(true));
  }
}

customElements.define("app-shell", AppShell);
