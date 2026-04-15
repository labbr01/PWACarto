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
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.8rem;
    }

    .title-wrap {
      min-width: 0;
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

    .header-actions {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
      justify-content: flex-end;
    }

    .pill {
      font-size: 0.75rem;
      padding: 0.25rem 0.5rem;
      border-radius: 999px;
      background: rgba(242, 239, 232, 0.2);
      border: 1px solid rgba(242, 239, 232, 0.35);
      white-space: nowrap;
    }

    .pill.online {
      background: rgba(95, 193, 107, 0.18);
      border-color: rgba(95, 193, 107, 0.55);
    }

    .pill.offline {
      background: rgba(255, 140, 66, 0.2);
      border-color: rgba(255, 140, 66, 0.55);
    }

    #installBtn {
      border: 1px solid rgba(242, 239, 232, 0.5);
      color: #f7f4eb;
      background: rgba(21, 50, 67, 0.45);
      border-radius: 8px;
      padding: 0.45rem 0.7rem;
      cursor: pointer;
      font-size: 0.8rem;
      display: none;
    }

    #installBtn.visible {
      display: inline-block;
    }

    #installStatus {
      font-size: 0.75rem;
      opacity: 0.9;
      white-space: nowrap;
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
    <div class="title-wrap">
      <h1>PWA Carto - Formation</h1>
      <p>MapLibre + GeoParquet local + Web Components</p>
    </div>
    <div class="header-actions">
      <div id="networkPill" class="pill">Reseau: ...</div>
      <button id="installBtn" type="button">Installer la PWA</button>
      <div id="installStatus"></div>
    </div>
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

    this.onInstallAvailability = (event) => {
      const btn = this.shadowRoot.getElementById("installBtn");
      const status = this.shadowRoot.getElementById("installStatus");
      const available = Boolean(event.detail?.available);
      const reason = event.detail?.reason || "";

      btn.classList.toggle("visible", available);
      if (available) {
        status.textContent = "";
        return;
      }

      if (reason === "installed") {
        status.textContent = "PWA installee";
      } else if (reason === "not-triggered") {
        status.textContent = "Installe via menu navigateur si le bouton n apparait pas";
      }
    };

    this.onInstallFeedback = (event) => {
      const status = this.shadowRoot.getElementById("installStatus");
      status.textContent = event.detail?.message || "";
    };

    this.onNetworkState = (event) => {
      const pill = this.shadowRoot.getElementById("networkPill");
      const isOnline = Boolean(event.detail?.online);
      pill.textContent = isOnline ? "Reseau: en ligne" : "Reseau: hors ligne";
      pill.classList.toggle("online", isOnline);
      pill.classList.toggle("offline", !isOnline);
    };
  }

  connectedCallback() {
    this.shadowRoot.getElementById("installBtn").addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("pwa-install-request"));
    });

    window.addEventListener("pwa-install-availability", this.onInstallAvailability);
    window.addEventListener("pwa-install-feedback", this.onInstallFeedback);
    window.addEventListener("pwa-network-state", this.onNetworkState);
  }

  disconnectedCallback() {
    window.removeEventListener("pwa-install-availability", this.onInstallAvailability);
    window.removeEventListener("pwa-install-feedback", this.onInstallFeedback);
    window.removeEventListener("pwa-network-state", this.onNetworkState);
  }
}

customElements.define("app-shell", AppShell);
