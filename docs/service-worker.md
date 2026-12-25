# Service Worker and Workbox stale module recovery

A service worker can keep serving the previous deploy's HTML (or answer a module request with the app shell) after a new deploy removes the old hashed chunks. The browser then fails to load a module script that was served as HTML, which is exactly what this package recovers from with one reload. This guide shows how to stop the stale response at the source and how to pair recovery with a service-worker update.

## How stale module responses happen

- **Stale precache:** the old service worker precached the previous `index.html`, which references hashed chunks (for example `/assets/index-a1b2c3.js`) that the new deploy deleted. Until the new worker activates, navigations get the old HTML and its dead chunk URLs.
- **Navigation fallback answering module requests:** a Workbox `NavigationRoute` (or an SPA fallback in a hand-written worker) that matches too broadly can return the app shell for a request to `/assets/*.js`, so the module script is served as `text/html`.
- **Long-lived runtime cache:** a `CacheFirst` runtime route for scripts without revisioning can pin an old chunk name to a cached HTML response.

## Denylist module and asset requests from the navigation fallback

The navigation fallback should only answer document navigations, never asset or module requests. With Workbox:

```js
import { registerRoute, NavigationRoute } from 'workbox-routing';
import { createHandlerBoundToURL } from 'workbox-precaching';

const handler = createHandlerBoundToURL('/index.html');
const navigationRoute = new NavigationRoute(handler, {
  denylist: [/^\/assets\//, /\.(?:js|mjs)$/, /^\/api\//],
});
registerRoute(navigationRoute);
```

In a hand-written worker, apply the same rule in the `fetch` handler: only fall back to the app shell when `event.request.mode === 'navigate'`, and let requests whose URL path starts with `/assets/` or ends in `.js`/`.mjs` go to the network (or fail) instead of returning HTML.

Also make sure the precache manifest is regenerated on every deploy so the new worker precaches the new `index.html` and chunk names, and old precache entries are cleaned up (`cleanupOutdatedCaches()` in Workbox).

## Pair recovery with a service-worker update

Install the recovery handler early, and ask the registration to check for a new worker so the reload lands on the new deploy instead of the stale one:

```js
import { installModuleScriptHtml } from 'module-script-html';

installModuleScriptHtml();

if ('serviceWorker' in navigator) {
  const registration = await navigator.serviceWorker.register('/sw.js');
  await registration.update();
}
```

Avoid reload loops:

- Let this package own the recovery reload: it reloads at most once per tab session for a module-served-as-HTML failure.
- Do not also reload on every `controllerchange` event unconditionally; that plus a recovery reload can bounce the tab. If you reload on `controllerchange`, guard it with a one-time flag in `sessionStorage` and only when a previous controller existed.
- Prefer `registration.update()` plus `skipWaiting`/`clients.claim` in the worker (or a user-facing new-version prompt) over forcing reloads from page code.

## Verify in DevTools

1. Open **Application → Service Workers** and confirm which worker is active and whether a new one is waiting.
2. In **Application → Cache Storage**, check the precache for the current deploy's `index.html` and hashed chunk names; delete stale caches and reload to reproduce the fresh-install path.
3. In the **Network** tab, request a deleted chunk URL and confirm the response is not `200 text/html` from the service worker: check the **Size** column, since `(ServiceWorker)` there means the worker answered it, while a fresh `404` (or the new chunk) means the stale fallback is gone. If it still fails, the console shows `Failed to load module script: Expected a JavaScript-or-Wasm module script but the server responded with a MIME type of "text/html"`; see the [error reference](error-reference.md).
4. Use **Update on reload** and **Bypass for network** while developing to separate service-worker caching from server/CDN caching; see [CDN and server caching](cdn-and-server-caching.md) for the server side.
