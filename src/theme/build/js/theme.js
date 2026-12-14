/* Catppuccin @flavor@ theme for OPNsense */
(function () {
  var OUT = ["@accent@", "@mauve@", "@blue@", "@green@", "@teal@", "@yellow@", "@peach@", "@red@", "@muted@", "@line@", "@base@", "@mantle@", "@border@", "@text@", "@lavender@", "@pink@", "@sapphire@", "@flamingo@", "@sky@"];
  var KEYS = ["backgroundColor", "borderColor", "pointBackgroundColor", "pointBorderColor", "hoverBackgroundColor", "hoverBorderColor"];
  var cx = document.createElement("canvas").getContext("2d");

  function hex(r, g, b) {
    return "#" + [r, g, b].map(function (v) { return ("0" + v.toString(16)).slice(-2); }).join("");
  }

  function parse(c) {
    cx.fillStyle = "#010203";
    cx.fillStyle = c;
    var s = cx.fillStyle;
    if (s === "#010203" && String(c).replace(/\s/g, "").toLowerCase() !== "#010203") return null;
    if (s.charAt(0) === "#") return [parseInt(s.substr(1, 2), 16), parseInt(s.substr(3, 2), 16), parseInt(s.substr(5, 2), 16), 1];
    var m = s.match(/[\d.]+/g);
    return [+m[0], +m[1], +m[2], m.length > 3 ? +m[3] : 1];
  }

  function pick(r, g, b) {
    var R = r / 255, G = g / 255, B = b / 255;
    var mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2, d = mx - mn;
    var s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    if (s < 0.12) return l > 0.5 ? "@line@" : "@muted@";
    if (s < 0.4 && l < 0.5) return "@muted@";
    var h = mx === R ? ((G - B) / d + 6) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4;
    h *= 60;
    if (h >= 345 || h < 15) return "@red@";
    if (h < 45) return "@peach@";
    if (h < 70) return "@yellow@";
    if (h < 170) return "@green@";
    if (h < 200) return "@teal@";
    if (h < 270) return "@blue@";
    return "@mauve@";
  }

  // Series colours: the accent first, then the rest of the palette without repeating it.
  var SERIES = ["@accent@", "@mauve@", "@blue@", "@teal@", "@green@", "@yellow@", "@red@", "@peach@", "@lavender@", "@pink@", "@sapphire@", "@flamingo@", "@sky@"].filter(function (c, i, a) { return a.indexOf(c) === i; });
  // The d3 default colours, mapped to the series colours in order.
  var CLASSIC = {};
  ["#1f77b4", "#ff7f0e", "#2ca02c", "#d62728", "#9467bd", "#8c564b", "#e377c2", "#7f7f7f", "#bcbd22", "#17becf"].forEach(function (c, i) { CLASSIC[c] = SERIES[i]; });

  function map(c) {
    if (typeof c !== "string") return c;
    var p = parse(c);
    if (!p || OUT.indexOf(hex(p[0], p[1], p[2])) >= 0) return c;
    var o = CLASSIC[hex(p[0], p[1], p[2])] || pick(p[0], p[1], p[2]);
    if (p[3] >= 1) return o;
    return "rgba(" + parseInt(o.substr(1, 2), 16) + "," + parseInt(o.substr(3, 2), 16) + "," + parseInt(o.substr(5, 2), 16) + "," + p[3] + ")";
  }

  function guard(arr) {
    return new Proxy(arr, {
      set: function (t, k, v) {
        t[k] = (typeof k === "string" && /^\d+$/.test(k)) ? map(v) : v;
        return true;
      }
    });
  }

  function fix(v) {
    if (Array.isArray(v)) return guard(v.map(map));
    if (typeof v === "function") return function () { var r = v.apply(this, arguments); return Array.isArray(r) ? r.map(map) : map(r); };
    return map(v);
  }

  function wrap(ds) {
    KEYS.forEach(function (k) {
      var d = Object.getOwnPropertyDescriptor(ds, k);
      if (d && d.get) return;
      var val = fix(ds[k]);
      try {
        Object.defineProperty(ds, k, { configurable: true, enumerable: true, get: function () { return val; }, set: function (v) { val = fix(v); } });
      } catch (e) {
        ds[k] = val;
      }
    });
  }

  var GRID = "rgba(@line-rgb@, 0.6)";

  function rgba(c, a) { return "rgba(" + parseInt(c.substr(1, 2), 16) + "," + parseInt(c.substr(3, 2), 16) + "," + parseInt(c.substr(5, 2), 16) + "," + a + ")"; }

  var plugin = {
    id: "catppuccin-recolor",
    beforeUpdate: function (chart) {
      /* 1.2.1: every thermal bar starts 20 degrees below zero so even a cool sensor gets a bar long enough for its label */
      if (chart.canvas && chart.canvas.id === "thermalsensors-chart" && chart.options.scales && chart.options.scales.x) {
        chart.options.scales.x.min = -20;
        (chart.data.datasets || []).forEach(function (ds) { ds.base = -20; });
      }
      var scales = chart.options.scales || {};
      Object.keys(scales).forEach(function (k) {
        try {
          scales[k].grid.color = GRID;
          scales[k].grid.borderColor = GRID;
          if (scales[k].border) scales[k].border.color = GRID;
        } catch (e) {}
      });
      var round = chart.config.type === "doughnut" || chart.config.type === "pie";
      (chart.data.datasets || []).forEach(function (ds) {
        wrap(ds);
        if (round && ds.borderColor == null) ds.borderColor = "@mantle@";
      });
    },
    beforeLayout: function (chart) {
      /* 1.2.1: runs after Chart.js has picked its default colours; when two series of a line or bar chart share a colour, give each series its own */
      var kind = chart.config.type, dsl = chart.data.datasets || [];
      if ((kind === "line" || kind === "bar") && dsl.length > 1) {
        var seen = {}, dup = false;
        dsl.forEach(function (ds) { var c = typeof ds.borderColor === "string" ? ds.borderColor : null; if (c) { if (seen[c]) dup = true; seen[c] = 1; } });
        if (dup) dsl.forEach(function (ds, i) {
          var c = SERIES[i % SERIES.length], m = typeof ds.backgroundColor === "string" ? /rgba\([^)]*,\s*([\d.]+)\)/.exec(ds.backgroundColor) : null;
          ds.borderColor = c; ds.pointBackgroundColor = c; ds.pointBorderColor = c; ds.hoverBorderColor = c; ds.hoverBackgroundColor = c;
          ds.backgroundColor = m ? rgba(c, m[1]) : c;
        });
      }
    }
  };

  function setupChart(C) {
    if (!C || C.__catppuccin) return;
    C.__catppuccin = true;
    try {
      C.register(plugin);
      C.defaults.color = "@text@";
      C.defaults.borderColor = "rgba(@text-rgb@,0.12)";
      C.defaults.font.family = "Inter, system-ui, sans-serif";
    } catch (e) {}
  }

  function setupSmoothie(S) {
    if (!S || !S.prototype || S.__catppuccin) return;
    S.__catppuccin = true;
    /* 1.2.1: room above and below the curve so the 3 px line is not cut off at its peak and at zero; the axis labels keep showing the real maximum and minimum */
    var stream = S.prototype.streamTo;
    if (stream) S.prototype.streamTo = function (canvas, delay) {
      try {
        var o = this.options;
        if (o && !o.yRangeFunction) {
          var pad = 0;
          o.yRangeFunction = function (r) { pad = (r.max - r.min) * 0.07 || 1; return { min: r.min - pad, max: r.max + pad }; };
          o.yMinFormatter = function (m, p) { return (Math.round(+m + pad) || 0).toFixed(p); };
          o.yMaxFormatter = function (m, p) { return (Math.round(+m - pad) || 0).toFixed(p); };
        }
      } catch (e) {}
      return stream.call(this, canvas, delay);
    };
    var add = S.prototype.addTimeSeries;
    S.prototype.addTimeSeries = function (ts, opts) {
      if (opts) ["strokeStyle", "fillStyle"].forEach(function (k) { if (typeof opts[k] === "string") opts[k] = map(opts[k]); });
      return add.call(this, ts, opts);
    };
  }

  function trap(name, fn) {
    if (window[name]) { fn(window[name]); return; }
    var holder;
    try {
      Object.defineProperty(window, name, {
        configurable: true,
        get: function () { return holder; },
        set: function (v) { holder = v; fn(v); }
      });
    } catch (e) {
      var t = setInterval(function () { if (window[name]) { clearInterval(t); fn(window[name]); } }, 50);
    }
  }

  // Only the Memory and Disk gauge canvases ("memory-chart", "disk-chart") are
  // changed: their detail line (e.g. "1362 / 32486 MB") is squeezed to fit the
  // gauge. Every other canvas goes straight to the original fillText. The wrapper
  // is installed once, and skipped if the canvas API is missing.
  var ctxProto = window.CanvasRenderingContext2D && window.CanvasRenderingContext2D.prototype;
  if (ctxProto && !ctxProto.__themeFillText) {
  var fillText = ctxProto.fillText;
  ctxProto.__themeFillText = true;
  ctxProto.fillText = function (t, x, y, w) {
    var c = this.canvas, id = c && c.id;
    if (w === undefined && (id === "memory-chart" || id === "disk-chart") && String(t).indexOf("/") >= 0 && window.Chart && window.Chart.getChart) {
      try {
        var a = window.Chart.getChart(c).getDatasetMeta(0).data[0];
        var m = /([0-9.]+)px/.exec(this.font);
        var dy = Math.abs(y - a.y) + (m ? +m[1] : 0);
        var room = Math.sqrt(Math.max(a.innerRadius * a.innerRadius - dy * dy, 0)) * 1.84;
        if (room > 0) { var ow = this.measureText(t).width, al = this.textAlign; if (ow > room) { w = room; if (al !== "center") x += (al === "right" || al === "end" ? -1 : 1) * (ow - room) / 2; } }
      } catch (e) {}
    }
    return w === undefined ? fillText.call(this, t, x, y) : fillText.call(this, t, x, y, w);
  };
  }

  trap("Chart", setupChart);
  trap("SmoothieChart", setupSmoothie);
})();

/* 1.0.1: pick dark or light text for chips whose background colour is set inline by the page */
(function () {
  var DARK = "@ink-dark@", LIGHT = "@ink-light@";
  function lum(r, g, b) {
    var c = [r, g, b].map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function hexLum(h) { return lum(parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)); }
  var ACCENT = "@accent@", dl = hexLum(DARK), ll = hexLum(LIGHT), queued = false;
  function fix() {
    queued = false;
    var list = document.querySelectorAll('.badge[style*="background"], .label[style*="background"]');
    for (var i = 0; i < list.length; i++) {
      var m = getComputedStyle(list[i]).backgroundColor.match(/[\d.]+/g);
      if (!m || m.length < 3 || (m.length > 3 && parseFloat(m[3]) < 0.5)) continue;
      var l = lum(+m[0], +m[1], +m[2]);
      var useDark = (l + 0.05) / (dl + 0.05) >= (ll + 0.05) / (l + 0.05);
      var best = Math.max((l + 0.05) / (dl + 0.05), (ll + 0.05) / (l + 0.05));
      /* 1.2.1: a mid-grey chip background reaches 4.5:1 with neither dark nor light text, so it takes the theme accent with dark text */
      if (best < 4.5) { list[i].style.setProperty("background-color", ACCENT, "important"); list[i].style.setProperty("color", DARK, "important"); continue; }
      list[i].style.setProperty("color", useDark ? DARK : LIGHT, "important");
    }
  }
  function queue() { if (!queued) { queued = true; (window.requestAnimationFrame || setTimeout)(fix); } }
  if (document.readyState !== "loading") queue(); else document.addEventListener("DOMContentLoaded", queue);
  if (window.MutationObserver) new MutationObserver(queue).observe(document.documentElement, { childList: true, subtree: true });
})();

/* 1.0.1: dark text for the temperature labels drawn inside the bright bars of the Thermal Sensors widget */
(function () {
  var proto = window.CanvasRenderingContext2D && window.CanvasRenderingContext2D.prototype;
  if (!proto || proto.__themeThermal) return;
  proto.__themeThermal = true;
  var prev = proto.fillText;
  proto.fillText = function (t, x, y) {
    if (this.canvas && this.canvas.id === "thermalsensors-chart" && /\u00b0\s*C/.test(String(t))) {
      var oldFill = this.fillStyle, oldAlign = this.textAlign, fg = "@base@";
      try {
        /* 1.2.1: a label wider than its bar is drawn just past the end of the bar, in the light text colour */
        var ch = window.Chart && window.Chart.getChart && window.Chart.getChart(this.canvas);
        var bars = ch && ch.getDatasetMeta(0).data, w = this.measureText(String(t)).width;
        for (var i = 0; bars && i < bars.length; i++) {
          var b = bars[i];
          if (Math.abs(b.y - y) <= (b.height || 20) / 2 + 2) {
            var lo = Math.min(b.x, b.base), hi = Math.max(b.x, b.base);
            var oldFont = this.font, sz = parseFloat(oldFont); while (w + 8 > hi - lo && sz > 9) { sz -= 1; this.font = oldFont.replace(/[\d.]+px/, sz + "px"); w = this.measureText(String(t)).width; } if (w + 8 > hi - lo) { this.textAlign = "left"; x = hi + 6; fg = window.Chart.defaults.color || "#ffffff"; }
            break;
          }
        }
      } catch (e) {}
      this.fillStyle = fg;
      var args = Array.prototype.slice.call(arguments); args[1] = x;
      var r = prev.apply(this, args);
      this.fillStyle = oldFill; this.textAlign = oldAlign; if (oldFont) this.font = oldFont;
      return r;
    }
    return prev.apply(this, arguments);
  };
})();

/* 1.0.1: theme palette for the pie and doughnut charts (Firewall > Log Files > Overview). Colours are set per slice and per legend dot, in order. */
(function () {
  var PAL = ["@accent@", "@mauve@", "@blue@", "@teal@", "@green@", "@yellow@", "@red@", "@peach@", "@lavender@", "@pink@", "@sapphire@", "@flamingo@", "@sky@"].filter(function (c, i, a) { return a.indexOf(c) === i; }), EDGE = "@base@", queued = false;
  function setp(el, prop, val) {
    if (el.style.getPropertyValue(prop) === val && el.style.getPropertyPriority(prop) === "important") return;
    el.style.setProperty(prop, val, "important");
  }
  /* 1.2.1: beyond the last palette colour the same colours come round again at lower opacity, so slice 13 does not look like slice 1 */
  function fade(i) { var r = Math.floor(i / PAL.length); return r === 0 ? "1" : r === 1 ? "0.6" : "0.35"; }
  function paint() {
    queued = false;
    var svgs = document.querySelectorAll("svg");
    for (var s = 0; s < svgs.length; s++) {
      var slices = svgs[s].querySelectorAll(".nv-pie .nv-slice");
      /* 1.2.1: stacked area and bar charts (Reporting > Insight) get one distinct palette colour per series */
      var grp = svgs[s].querySelectorAll(".nv-stackedarea .nv-group, .nv-multibar .nv-group");
      for (var g = 0; g < grp.length; g++) {
        var gc = PAL[g % PAL.length];
        setp(grp[g], "fill", gc); setp(grp[g], "stroke", gc);
        var shapes = grp[g].querySelectorAll("path.nv-area, rect");
        for (var q = 0; q < shapes.length; q++) { setp(shapes[q], "fill", gc); if (g >= PAL.length) setp(shapes[q], "fill-opacity", fade(g)); }
      }
      if (!slices.length && !grp.length) continue;
      for (var i = 0; i < slices.length; i++) {
        var col = PAL[i % PAL.length], path = slices[i].querySelector("path");
        if (path) { setp(path, "fill", col); setp(path, "stroke", EDGE); setp(path, "fill-opacity", fade(i)); }
      }
      var dots = svgs[s].querySelectorAll(".nv-legend .nv-series .nv-legend-symbol");
      for (var k = 0; k < dots.length; k++) {
        var c2 = PAL[k % PAL.length];
        setp(dots[k], "fill", c2); setp(dots[k], "stroke", c2); setp(dots[k], "fill-opacity", fade(k));
      }
    }
  }
  function queue() { if (!queued) { queued = true; (window.requestAnimationFrame || setTimeout)(paint); } }
  if (document.readyState !== "loading") queue(); else document.addEventListener("DOMContentLoaded", queue);
  if (window.MutationObserver) new MutationObserver(queue).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "d"] });
})();
