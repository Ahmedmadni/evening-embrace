let registrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;

export function registerAfterHoursPwa() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !import.meta.env.PROD) {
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
