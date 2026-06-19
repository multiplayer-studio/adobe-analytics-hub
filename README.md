# adobe-analytics-hub

A drop-in, embeddable Adobe Analytics layer. Host [`script.js`](script.js) on a CDN, load it on any site, and call `init()` once. Every event — prebuilt, custom, or manual — flows through one emitter that builds a consistent Adobe data-layer envelope for you.

## Install (jsDelivr)

jsDelivr serves files straight from GitHub. Pin a tag or commit for production; `@latest` / `@main` track the head.

```html
<!-- pinned to a release tag (recommended) -->
<script src="https://cdn.jsdelivr.net/gh/multiplayer-studio/adobe-analytics-hub@v1.0.0/script.js"></script>

<!-- or always-latest from main -->
<script src="https://cdn.jsdelivr.net/gh/multiplayer-studio/adobe-analytics-hub@main/script.js"></script>
```

To cut a pinned version, push a git tag (`git tag v1.0.0 && git push --tags`) and use it in the URL.

## Quick start

```html
<script src="https://cdn.jsdelivr.net/gh/multiplayer-studio/adobe-analytics-hub@v1.0.0/script.js"></script>
<script>
  AdobeAnalyticsHub.init({
    // ---- instance config (unique per site) ----
    adobeScriptSrc: "https://assets.adobedtm.com/.../launch.min.js",
    pageNamePrefix: "US-HD-",
    pageTitleMap: [
      { slug: "/", label: "Home" },
      { slug: "/how-it-works", label: "How-it-works" },
    ],
    country: "US",
    language: "en-US",

    // ---- prebuilt trackers: `true`, or an object to override ----
    events: {
      pageLoad: true,
      downloadClicks: true,
      ctaClicks: true,
      linkClicks: true,
      accordionClicks: true,
      formStart: true,
      formDropdown: true,
      scrollDepth: { milestones: [25, 50, 75, 100] },
      declarative: true,
    },
  });
</script>
```

After init, emit from anywhere:

```js
sendAdobeEvent("ctaClick", { ctaInfo: { ctaName: "Sign up" } });
```

## How it works

There is **one emitter** behind everything. Prebuilt trackers, custom trackers, and manual calls all funnel through it, so `web.webPageDetails` (URL, page name, timestamp, country, language, site section) is assembled once and never hand-typed.

```jsonc
// every event becomes:
{
  "event": "ctaClick",
  "_amazonlastmile": { "ctaInfo": { "ctaName": "Sign up" } },  // your lastMileData
  "web": {
    "webPageDetails": { "URL": "...", "name": "US-HD-Home", "timestamp": "...", "country": "US", "language": "en-US", "siteSection": "home" },
    "webInteraction": { "type": "other", "URL": "...", "name": "Sign up" }
  }
}
```

The wrapper key (`_amazonlastmile`) is configurable via `dataNamespace`.

## Configuration

| Key | Type | Default | Description |
| --- | --- | --- | --- |
| `adobeScriptSrc` | string | `""` | Your Adobe Launch script URL. Injected into `<head>`. Leave empty if Adobe is loaded elsewhere. |
| `pageNamePrefix` | string | `""` | Prepended to every resolved page name (e.g. `"US-HD-"`). |
| `pageTitleMap` | array | `[]` | `[{ slug, label }]` mapping paths to page names. Unmapped paths fall back to a title-cased slug. |
| `country` | string | `""` | Added to `webPageDetails.country` when set. |
| `language` | string | `navigator.language` | Added to `webPageDetails.language`. |
| `dataNamespace` | string | `"_amazonlastmile"` | The key your `lastMileData` is wrapped under. |
| `optOutKey` | string | `"user_opted_out_tracking"` | `localStorage` key; if `"true"`, init does nothing. |
| `dataLayerName` | string | `"adobeDataLayer"` | Name of the global array events are pushed to. |
| `events` | object | `{}` | Prebuilt trackers to enable — see below. |
| `custom` | array | `[]` | Custom trackers — see below. |

## Prebuilt trackers

Enable under the `events` key — set to `true`, or pass an object to override its `selector` / options. Each is wired up once on DOM ready.

```js
AdobeAnalyticsHub.init({
  events: {
    pageLoad: true,
    scrollDepth: { milestones: [50, 100] },
  },
});
```

| Tracker | Event(s) emitted | Default trigger | Override |
| --- | --- | --- | --- |
| `pageLoad` | `pageLoad` | on load | — |
| `downloadClicks` | `downloadClick` | click on `a[data-aa-role="download"]` | `{ selector }` |
| `ctaClicks` | `ctaClick` | click on `a[data-aa-role="cta"], [type="submit"]` | `{ selector }` |
| `linkClicks` | `linkClick` | click on other `a` | `{ selector }` |
| `accordionClicks` | `linkClick` (with `accordionClick: 1`) | click on `details` | `{ selector }` |
| `formStart` | `formStart` | first focus/input in a `form` | `{ selector }` |
| `formDropdown` | `formDropdownSelection` | input on `select` | `{ selector }` |
| `scrollDepth` | `scrollReach25/50/75/100` | scroll milestones | `{ milestones: [...] }` |
| `declarative` | any `data-aa-event` value | click on `[data-aa-event]` | `{ trigger }` |

Form name is read from `data-aa-tag` on the `<form>` (falling back to `name`/`id`).

## Declarative tracking

With `declarative: true`, tag HTML and it emits on click — no JS:

```html
<a
  data-aa-event="ctaClick"
  data-aa-group="ctaInfo"
  data-aa-cta-name="Sign up"
>Sign up</a>
```

- `data-aa-event` — the event name (required).
- `data-aa-group` — nests the collected keys under this key in `lastMileData` (e.g. `ctaInfo`).
- `data-aa-*` — any other `data-aa-` attribute is collected (kebab → camelCase) into the payload.
- `data-aa-payload` — a JSON string merged into the payload, for deep nesting.
- `data-aa-interaction-type` — overrides `webInteraction.type` (default `"other"`).

`webInteraction` (URL + name) is filled from the element automatically.

## Custom trackers

A custom tracker is `{ name, setup(emit, ctx) }`. `setup` runs once on DOM ready; wire up your own listeners and call `emit` whenever. `ctx` gives you the same helpers the builtins use.

```js
AdobeAnalyticsHub.init({
  // ...config...
  custom: [
    {
      name: "videoTracking",
      setup: function (emit, ctx) {
        document.querySelectorAll("video").forEach(function (video) {
          video.addEventListener("play", function () {
            emit("videoStart", {
              videoInfo: { videoName: (video.currentSrc || video.src).split("/").pop() },
            });
          });
          video.addEventListener("ended", function () {
            emit("videoComplete", {
              videoInfo: { videoTime: Math.round(video.currentTime) },
            });
          });
        });
      },
    },
  ],
});
```

`ctx` contains: `config`, `emit`, `resolvePageName(pathname)`, `pageDetails(extra)`, `checkLocation(el)`, `sha256(text)`.

## The emitter API

```js
sendAdobeEvent(eventName, lastMileData, options);
// also: AdobeAnalyticsHub.emit(...) and the `emit` passed into trackers
```

| Argument | Description |
| --- | --- |
| `eventName` | The Adobe event name. |
| `lastMileData` | Object wrapped under `dataNamespace`. Omitted from the payload when empty. |
| `options.webPageDetails` | Merged into `web.webPageDetails`. |
| `options.webInteraction` | Set as `web.webInteraction`. |
| `options.web` | Merged into `web` (e.g. `{ webReferrer: { URL } }`). |
| `options.extra` | Merged at the top level (e.g. `{ pageLoadTime }`). |

Returns the pushed payload object.

## Opt-out

If `localStorage["user_opted_out_tracking"] === "true"` (or your configured `optOutKey`), `init()` returns immediately and nothing is loaded or tracked.
