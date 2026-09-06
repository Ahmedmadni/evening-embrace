let registrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;

function isPreviewOrDevContext(): boolean {
  if (!import.meta.env.PROD) return true;
  const hostname = window.location.hostname;
  return (
    window.self !== window.top ||
    hostname.startsWith("id-preview--") ||
    hostname.startsWith("preview--") ||
    hostname === "lovableproject.com" ||
    hostname.endsWith(".lovableproject.com") ||
    hostname === "lovableproject-dev.com" ||
    hostname.endsWith(".lovableproject-dev.com") ||
    hostname === "beta.lovable.dev" ||
    hostname.endsWith(".beta.lovable.dev") ||
    new URLSearchParams(window.location.search).get("sw") === "off"
  );
}

async function unregisterStaleAppWorkers() {
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      registrations
        .filter((registration) => registration.active?.scriptURL.endsWith("/sw.js"))
        .map((registration) => registration.unregister()),
    );
  } catch {
    // ignore — cleanup is best-effort
  }
}

export function registerAfterHoursPwa() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return () => undefined;
  }

  if (isPreviewOrDevContext()) {
    void unregisterStaleAppWorkers();
    return () => undefined;
  }

  const register = () => {
    if (!registrationPromise) {
      registrationPromise = navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch((error) => {
          console.warn("PWA service worker registration failed", error);
          return null;
        });
    }
    return registrationPromise;
  };

  const onLoad = () => {
    void register();
  };

  const onOnline = () => {
    void register().then((registration) => registration?.update());
  };

  if (document.readyState === "complete") {
    void register();
  } else {
    window.addEventListener("load", onLoad, { once: true });
  }
  window.addEventListener("online", onOnline);

  return () => {
    window.removeEventListener("load", onLoad);
    window.removeEventListener("online", onOnline);
  };
}
