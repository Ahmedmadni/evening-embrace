import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const manifest = JSON.parse(read("public/manifest.webmanifest"));
const sw = read("public/sw.js");
const root = read("src/routes/__root.tsx");
const register = read("src/lib/pwa/registerPwa.ts");
const offline = read("public/offline.html");

const checks = [
  [manifest.name === "AFTER HOURS — Just You Two" && manifest.short_name === "AFTER HOURS", "manifest carries the product identity"],
  [manifest.start_url === "/" && manifest.scope === "/" && manifest.display === "standalone", "manifest is installable as a standalone root-scoped app"],
  [Array.isArray(manifest.icons) && manifest.icons.some((icon) => icon.purpose === "any") && manifest.icons.some((icon) => icon.purpose === "maskable"), "manifest provides regular and maskable icons"],
  [root.includes('rel: "manifest"') && root.includes('/manifest.webmanifest'), "root document links the web app manifest"],
  [root.includes("mobile-web-app-capable") && root.includes("apple-mobile-web-app-capable"), "mobile standalone metadata is present"],
  [root.includes("registerAfterHoursPwa") && register.includes("navigator.serviceWorker") && register.includes('.register("/sw.js"'), "production app registers the service worker"],
  [register.includes("import.meta.env.PROD"), "service worker registration is disabled during development"],
  [sw.includes('request.mode === "navigate"') && sw.includes('caches.match("/offline.html")'), "offline navigation falls back to the dedicated offline page"],
  [sw.includes('/assets/positions/') && sw.includes("isSensitivePath"), "sensitive position images are explicitly excluded from PWA caching"],
  [sw.includes('["script", "style", "font"]') && sw.includes("staleWhileRevalidate"), "only non-sensitive static app assets get runtime caching"],
  [!sw.includes('cache.put(request') || sw.includes('response.type === "basic"'), "runtime cache accepts only safe same-origin basic responses"],
  [offline.includes("لا يتم حفظ نسخة HTML شخصية") && offline.includes("إعادة المحاولة"), "offline fallback explains the privacy boundary and provides retry"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
console.log("PWA foundation QA passed.");
