/**
 * AdobeAnalyticsHub
 * -----------------
 * A drop-in, embeddable Adobe Analytics layer. Host this file on a CDN, load
 * it on any site, and call AdobeAnalyticsHub.init() once. Every event flows
 * through one emitter that builds a consistent Adobe data-layer envelope.
 *
 * See README.md for config options, prebuilt trackers, and usage examples.
 */
(function (global) {
  "use strict";

  // ------------------------------------------------------------------
  // Internal state
  // ------------------------------------------------------------------
  var state = {
    config: null,
    emit: null,
    initialized: false,
  };

  var DEFAULTS = {
    adobeScriptSrc: "",
    pageNamePrefix: "",
    pageTitleMap: [],
    country: "",
    language:
      typeof navigator !== "undefined" && navigator.language
        ? navigator.language
        : "en-US",
    dataNamespace: "_amazonlastmile",
    optOutKey: "user_opted_out_tracking",
    dataLayerName: "adobeDataLayer",
    custom: [],
  };

  // Reserved data-aa-* attributes that drive behaviour rather than payload.
  var RESERVED_AA = ["event", "group", "payload", "trigger", "interaction-type", "role", "tag"];

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------
  function assign(target) {
    for (var i = 1; i < arguments.length; i++) {
      var src = arguments[i];
      if (!src) continue;
      for (var k in src) {
        if (Object.prototype.hasOwnProperty.call(src, k)) target[k] = src[k];
      }
    }
    return target;
  }

  function kebabToCamel(str) {
    return str.replace(/-([a-z0-9])/g, function (_, c) {
      return c.toUpperCase();
    });
  }

  function isEmpty(obj) {
    if (!obj) return true;
    for (var k in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, k)) return false;
    }
    return true;
  }

  function sha256(text) {
    var msgBuffer = new TextEncoder().encode(text);
    return crypto.subtle.digest("SHA-256", msgBuffer).then(function (hashBuffer) {
      return Array.prototype.map
        .call(new Uint8Array(hashBuffer), function (b) {
          return b.toString(16).padStart(2, "0");
        })
        .join("");
    });
  }

  function checkLocation(element) {
    if (element.closest("header")) return "header";
    if (element.closest("footer")) return "footer";
    if (element.closest("main")) return "main";
    return "content";
  }

  function resolvePageName(pathname) {
    var config = state.config;
    var match = null;
    var map = config.pageTitleMap || [];
    for (var i = 0; i < map.length; i++) {
      if (map[i].slug === pathname) {
        match = map[i];
        break;
      }
    }
    var label;
    if (match) {
      label = match.label;
    } else if (pathname && pathname.length > 1) {
      label = pathname.charAt(1).toUpperCase() + pathname.slice(2);
    } else {
      label = document.title;
    }
    return (config.pageNamePrefix || "") + label;
  }

  function pageDetails(extra) {
    var config = state.config;
    var pathname = global.location.pathname;
    var details = {
      URL: document.URL,
      name: resolvePageName(pathname),
      domain: document.domain,
      timestamp: Math.floor(Date.now() / 1000).toString(),
      siteSection: pathname === "/" ? "home" : pathname.split("/")[1],
    };
    if (config.country) details.country = config.country;
    if (config.language) details.language = config.language;
    if (extra) assign(details, extra);
    return details;
  }

  function onReady(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  // The emitter — the single source of truth for every event. lastMileData is
  // wrapped under config.dataNamespace; options route into the web envelope or
  // the top level. See README.md for the full options reference.
  function createEmitter(config) {
    return function emit(eventName, lastMileData, options) {
      options = options || {};
      var layer = (global[config.dataLayerName] = global[config.dataLayerName] || []);

      var payload = {
        event: eventName,
        web: { webPageDetails: pageDetails(options.webPageDetails) },
      };

      if (!isEmpty(lastMileData)) {
        payload[config.dataNamespace] = lastMileData;
      }
      if (options.webInteraction) {
        payload.web.webInteraction = options.webInteraction;
      }
      if (options.web) {
        for (var k in options.web) {
          if (!Object.prototype.hasOwnProperty.call(options.web, k)) continue;
          if (k === "webPageDetails") {
            assign(payload.web.webPageDetails, options.web.webPageDetails);
          } else {
            payload.web[k] = options.web[k];
          }
        }
      }
      if (options.extra) assign(payload, options.extra);

      layer.push(payload);
      return payload;
    };
  }

  // ------------------------------------------------------------------
  // Prebuilt trackers. Each is `fn(emit, ctx, options)` and is invoked
  // once on DOM ready when enabled. `options` is `{}` when toggled with
  // `true`, or the object you passed.
  // ------------------------------------------------------------------
  var BUILTIN = {};

  BUILTIN.pageLoad = function (emit) {
    var params = new URLSearchParams(global.location.search);
    var previousPage =
      params.get("referrerPage") ||
      localStorage.getItem("previousPageName") ||
      "";
    localStorage.setItem("previousPageName", document.title);

    emit("pageLoad", null, {
      extra: { pageLoadTime: Math.round(performance.now()) },
      web: { webReferrer: { URL: document.referrer } },
      webPageDetails: { previousPage: previousPage },
    });
  };

  BUILTIN.downloadClicks = function (emit, ctx, options) {
    var selector = options.selector || 'a[data-aa-role="download"]';
    document.querySelectorAll(selector).forEach(function (element) {
      element.addEventListener("click", function (event) {
        var el = event.currentTarget;
        var match = el.href.match(/\.([^./\\]+)$/);
        emit(
          "downloadClick",
          { fileInfo: { fileName: el.href, fileType: match ? match[1] : "" } },
          {
            webInteraction: {
              type: "download",
              URL: el.href || "",
              name: el.innerText,
            },
          }
        );
      });
    });
  };

  BUILTIN.ctaClicks = function (emit, ctx, options) {
    var selector = options.selector || 'a[data-aa-role="cta"], [type="submit"]';
    document.querySelectorAll(selector).forEach(function (element) {
      element.addEventListener("click", function (event) {
        var el = event.currentTarget;
        emit(
          "ctaClick",
          { ctaInfo: { ctaName: el.innerText, ctaLocation: checkLocation(el) } },
          {
            webInteraction: {
              type: "other",
              URL: el.href || "",
              name: el.innerText,
            },
          }
        );
      });
    });
  };

  BUILTIN.linkClicks = function (emit, ctx, options) {
    var selector =
      options.selector ||
      'a:not([data-aa-role="cta"], [data-aa-role="download"])';
    document.querySelectorAll(selector).forEach(function (element) {
      element.addEventListener("click", function (event) {
        var el = event.currentTarget;
        emit(
          "linkClick",
          { linkInfo: { linkName: el.innerText, linkLocation: checkLocation(el) } },
          {
            webInteraction: {
              type: "other",
              URL: el.href || "",
              name: el.innerText,
            },
          }
        );
      });
    });
  };

  BUILTIN.accordionClicks = function (emit, ctx, options) {
    var selector = options.selector || "details";
    document.querySelectorAll(selector).forEach(function (element) {
      element.addEventListener("click", function (event) {
        var el = event.currentTarget;
        var summary = el.querySelector("summary");
        var name = summary ? summary.innerText : "";
        var section = el.closest("section");
        var container = section ? section.id : "";

        emit(
          "linkClick",
          {
            linkInfo: {
              linkName: container,
              accordionClick: 1,
              linkLocation: checkLocation(el),
              faqName: name,
            },
          },
          {
            webInteraction: {
              name: name,
              type: "other",
              URL: global.location.href,
            },
          }
        );
      });
    });
  };

  BUILTIN.formStart = function (emit, ctx, options) {
    var selector = options.selector || "form";
    var started = new WeakMap();
    document.querySelectorAll(selector).forEach(function (form) {
      var fire = function () {
        if (started.has(form)) return;
        started.set(form, true);
        emit("formStart", {
          formInfo: { formName: form.dataset.aaTag || form.name || form.id || "" },
        });
      };
      // First real interaction with the form starts it.
      form.addEventListener("focusin", fire);
      form.addEventListener("input", fire);
    });
  };

  BUILTIN.formDropdown = function (emit, ctx, options) {
    var selector = options.selector || "select";
    document.querySelectorAll(selector).forEach(function (select) {
      select.addEventListener("input", function (event) {
        var el = event.currentTarget;
        var form = el.closest("form");
        emit("formDropdownSelection", {
          formInfo: {
            formName: form ? form.dataset.aaTag : "",
            formDropdownSelection: el.value,
          },
        });
      });
    });
  };

  BUILTIN.scrollDepth = function (emit, ctx, options) {
    var milestones = options.milestones || [25, 50, 75, 100];
    var triggered = {};
    var isThrottled = false;

    var handleScroll = function () {
      if (isThrottled) return;
      isThrottled = true;
      setTimeout(function () {
        var scrollTop = global.scrollY || document.documentElement.scrollTop;
        var docHeight = document.documentElement.scrollHeight;
        var winHeight = global.innerHeight;
        var scrollPercent = (scrollTop / (docHeight - winHeight)) * 100;

        milestones.forEach(function (point) {
          if (scrollPercent >= point && !triggered[point]) {
            triggered[point] = true;
            emit("scrollReach" + point, { scrollInfo: { depth: point } });
          }
        });

        if (triggered[milestones[milestones.length - 1]]) {
          global.removeEventListener("scroll", handleScroll);
        }
        isThrottled = false;
      }, 150);
    };

    global.addEventListener("scroll", handleScroll);
  };

  // Declarative tracking: emits when an element carrying data-aa-event is
  // triggered, collecting data-aa-* attributes into the payload. See README.md.
  BUILTIN.declarative = function (emit, ctx, options) {
    var trigger = options.trigger || "click";
    document.addEventListener(
      trigger,
      function (event) {
        var el = event.target.closest("[data-aa-event]");
        if (!el) return;

        var group = el.getAttribute("data-aa-group");
        var data = {};
        var bag = group ? (data[group] = {}) : data;

        var payloadAttr = el.getAttribute("data-aa-payload");
        if (payloadAttr) {
          try {
            assign(bag, JSON.parse(payloadAttr));
          } catch (e) {
            /* ignore malformed JSON */
          }
        }

        Array.prototype.forEach.call(el.attributes, function (attr) {
          if (attr.name.indexOf("data-aa-") !== 0) return;
          var key = attr.name.slice("data-aa-".length);
          if (RESERVED_AA.indexOf(key) >= 0) return;
          bag[kebabToCamel(key)] = attr.value;
        });

        emit(el.getAttribute("data-aa-event"), data, {
          webInteraction: {
            type: el.getAttribute("data-aa-interaction-type") || "other",
            URL: el.href || global.location.href,
            name: el.innerText,
          },
        });
      },
      true
    );
  };

  // ------------------------------------------------------------------
  // _satellite gate — call pageBottom once Launch has loaded.
  // ------------------------------------------------------------------
  function waitForSatellite() {
    var iv = setInterval(function () {
      if (global._satellite) {
        clearInterval(iv);
        if (typeof global._satellite.pageBottom === "function") {
          global._satellite.pageBottom();
        }
      }
    }, 50);
    setTimeout(function () {
      clearInterval(iv);
    }, 15000);
  }

  function injectAdobeScript(src) {
    if (!src || document.getElementById("adobeAnalyticsScript")) return;
    var s = document.createElement("script");
    s.src = src;
    s.async = false;
    s.id = "adobeAnalyticsScript";
    document.head.appendChild(s);
  }

  // ------------------------------------------------------------------
  // Public API
  // ------------------------------------------------------------------
  var Hub = {};

  Hub.init = function (userConfig) {
    userConfig = userConfig || {};

    if (state.initialized) {
      console.warn("[AdobeAnalyticsHub] init() called more than once — ignoring.");
      return Hub;
    }

    var config = assign({}, DEFAULTS, userConfig);
    state.config = config;

    if (localStorage.getItem(config.optOutKey) === "true") {
      return Hub; // user opted out — do nothing.
    }

    global[config.dataLayerName] = global[config.dataLayerName] || [];

    var emit = createEmitter(config);
    state.emit = emit;
    Hub.emit = emit;
    Hub.sendAdobeEvent = emit;
    global.sendAdobeEvent = emit; // global emitter, callable anywhere.

    var ctx = {
      config: config,
      emit: emit,
      resolvePageName: resolvePageName,
      pageDetails: pageDetails,
      checkLocation: checkLocation,
      sha256: sha256,
    };
    Hub.ctx = ctx;

    injectAdobeScript(config.adobeScriptSrc);

    var events = userConfig.events || {};

    onReady(function () {
      // Run each enabled prebuilt tracker.
      for (var key in BUILTIN) {
        if (!Object.prototype.hasOwnProperty.call(BUILTIN, key)) continue;
        var opt = events[key];
        if (!opt) continue;
        try {
          BUILTIN[key](emit, ctx, opt === true ? {} : opt);
        } catch (e) {
          console.error("[AdobeAnalyticsHub] tracker '" + key + "' failed:", e);
        }
      }

      // Run custom trackers.
      (config.custom || []).forEach(function (tracker) {
        if (!tracker || typeof tracker.setup !== "function") return;
        try {
          tracker.setup(emit, ctx);
        } catch (e) {
          console.error(
            "[AdobeAnalyticsHub] custom tracker '" +
              (tracker.name || "?") +
              "' failed:",
            e
          );
        }
      });

      waitForSatellite();
    });

    state.initialized = true;
    return Hub;
  };

  // Expose helpers for advanced / custom use.
  Hub.sha256 = sha256;
  Hub.checkLocation = checkLocation;

  global.AdobeAnalyticsHub = Hub;
})(typeof window !== "undefined" ? window : this);
