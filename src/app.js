import "./components/app-shell.js";

let deferredInstallPrompt = null;

function publishNetworkState() {
  window.dispatchEvent(
    new CustomEvent("pwa-network-state", {
      detail: {
        online: navigator.onLine
      }
    })
  );
}

window.addEventListener("online", publishNetworkState);
window.addEventListener("offline", publishNetworkState);

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  window.dispatchEvent(
    new CustomEvent("pwa-install-availability", {
      detail: {
        available: true,
        reason: "ready"
      }
    })
  );
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  window.dispatchEvent(
    new CustomEvent("pwa-install-availability", {
      detail: {
        available: false,
        reason: "installed"
      }
    })
  );
});

window.addEventListener("pwa-install-request", async () => {
  if (!deferredInstallPrompt) {
    window.dispatchEvent(
      new CustomEvent("pwa-install-feedback", {
        detail: {
          status: "unavailable",
          message: "Installation non disponible pour ce navigateur/session."
        }
      })
    );
    return;
  }

  deferredInstallPrompt.prompt();
  const choice = await deferredInstallPrompt.userChoice;

  window.dispatchEvent(
    new CustomEvent("pwa-install-feedback", {
      detail: {
        status: choice.outcome,
        message:
          choice.outcome === "accepted"
            ? "Installation acceptee."
            : "Installation annulee."
      }
    })
  );

  deferredInstallPrompt = null;
  window.dispatchEvent(
    new CustomEvent("pwa-install-availability", {
      detail: {
        available: false,
        reason: "consumed"
      }
    })
  );
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.error("Service worker registration failed:", error);
    });

    publishNetworkState();

    setTimeout(() => {
      if (!deferredInstallPrompt) {
        window.dispatchEvent(
          new CustomEvent("pwa-install-availability", {
            detail: {
              available: false,
              reason: "not-triggered"
            }
          })
        );
      }
    }, 2000);
  });
}
