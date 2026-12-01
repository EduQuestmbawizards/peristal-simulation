/**
 * Peristal Virtual Prototype - Canvas Chart Renderers
 * High-performance 2D canvas drawing for shared-axis acoustic waveforms and
 * discrete acquisition trend scatter/step graphs.
 */

window.Peristal = window.Peristal || {};

(function() {
  // Render dual shared-time-axis waveforms for RAW and FILTERED acoustic signals
  function renderWaveforms(rawCanvas, filteredCanvas, rawSamples, filteredSamples, detectedEvents, options) {
    if (!rawCanvas || !filteredCanvas) return;
    options = options || {};

    var windowSec = options.windowSec || 20;
    var contactQuality = options.contactQuality !== undefined ? options.contactQuality : 95;
    var playheadProgress = options.playheadProgress || 0;
    var zoomLevel = options.zoomLevel || 1.0;
    var panOffset = options.panOffset || 0;
    var isContactLoss = contactQuality < 40;

    var width = rawCanvas.clientWidth || 800, height = rawCanvas.clientHeight || 140;
    var dpr = window.devicePixelRatio || 1;
    rawCanvas.width = width * dpr; rawCanvas.height = height * dpr;
    filteredCanvas.width = width * dpr; filteredCanvas.height = height * dpr;

    var rawCtx = rawCanvas.getContext("2d"), filtCtx = filteredCanvas.getContext("2d");
    rawCtx.scale(dpr, dpr); filtCtx.scale(dpr, dpr);

    rawCtx.fillStyle = "#090d16"; rawCtx.fillRect(0, 0, width, height);
    filtCtx.fillStyle = "#090d16"; filtCtx.fillRect(0, 0, width, height);

    drawTimeGrid(rawCtx, width, height, windowSec, zoomLevel, panOffset, "RAW (12-bit ADC)");
    drawTimeGrid(filtCtx, width, height, windowSec, zoomLevel, panOffset, "FILTERED (200-1000 Hz proposed simulation band)");

    if (isContactLoss) {
      drawFlatContactLoss(rawCtx, width, height);
      drawFlatContactLoss(filtCtx, width, height);
      return;
    }

    if (rawSamples && rawSamples.length > 0) {
      drawWaveformLine(rawCtx, rawSamples, width, height, zoomLevel, panOffset, "#94a3b8", 1.2);
    }
    if (filteredSamples && filteredSamples.length > 0) {
      drawWaveformLine(filtCtx, filteredSamples, width, height, zoomLevel, panOffset, "#14b8a6", 1.8);
      if (detectedEvents && detectedEvents.length > 0) {
        drawBurstOverlays(filtCtx, detectedEvents, width, height, windowSec, zoomLevel, panOffset);
      }
    }
    if (playheadProgress > 0 && playheadProgress <= 1.0) {
      drawPlayhead(rawCtx, width, height, playheadProgress, zoomLevel, panOffset);
      drawPlayhead(filtCtx, width, height, playheadProgress, zoomLevel, panOffset);
    }
  }

  function drawTimeGrid(ctx, w, h, windowSec, zoom, pan, title) {
    ctx.save();
    ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

    var visDur = windowSec / zoom, startT = pan * windowSec;
    var stepSec = visDur <= 5 ? 0.5 : (visDur <= 15 ? 1.0 : (visDur <= 30 ? 2.0 : 10.0));
    ctx.fillStyle = "#64748b"; ctx.font = "10px monospace"; ctx.textAlign = "center";

    var tFirst = Math.ceil(startT / stepSec) * stepSec;
    for (var t = tFirst; t <= startT + visDur; t += stepSec) {
      var x = ((t - startT) / visDur) * w;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      ctx.fillText(t.toFixed(1) + "s", x, h - 4);
    }
    ctx.textAlign = "left"; ctx.fillStyle = "#38bdf8"; ctx.font = "11px sans-serif";
    ctx.fillText(title, 8, 14);
    ctx.restore();
  }

  function drawWaveformLine(ctx, samples, w, h, zoom, pan, strokeStyle, lineWidth) {
    var tot = samples.length, vis = Math.floor(tot / zoom);
    var startIdx = Math.floor(pan * tot), count = Math.min(tot, startIdx + vis) - startIdx;
    if (count <= 1) return;

    var midY = h / 2, ampScale = (h / 2) * 0.90;
    ctx.save(); ctx.strokeStyle = strokeStyle; ctx.lineWidth = lineWidth;
    ctx.beginPath();

    var step = count / w;
    for (var x = 0; x < w; x++) {
      var bS = Math.floor(startIdx + x * step), bE = Math.min(tot, Math.floor(startIdx + (x + 1) * step));
      var minV = 0, maxV = 0;
      for (var s = bS; s < bE; s++) {
        var v = samples[s]; if (v < minV) minV = v; if (v > maxV) maxV = v;
      }
      var yMin = midY - maxV * ampScale, yMax = midY - minV * ampScale;
      if (x === 0) ctx.moveTo(x, yMin); else ctx.lineTo(x, yMin);
      ctx.lineTo(x, yMax);
    }
    ctx.stroke(); ctx.restore();
  }

  function drawBurstOverlays(ctx, events, w, h, windowSec, zoom, pan) {
    var visDur = windowSec / zoom, startT = pan * windowSec;
    ctx.save();
    for (var i = 0; i < events.length; i++) {
      var evt = events[i];
      var x1 = ((evt.startMs / 1000 - startT) / visDur) * w;
      var x2 = (((evt.startMs + evt.durationMs) / 1000 - startT) / visDur) * w;
      var boxW = Math.max(3, x2 - x1);
      if (x2 < 0 || x1 > w) continue;

      ctx.fillStyle = "rgba(6, 182, 212, 0.18)"; ctx.fillRect(x1, 18, boxW, h - 36);
      ctx.strokeStyle = "rgba(45, 212, 191, 0.8)"; ctx.lineWidth = 1; ctx.strokeRect(x1, 18, boxW, h - 36);

      var badge = "BURST #" + (i + 1) + " • " + evt.durationMs + "ms";
      ctx.font = "9px monospace";
      var tw = ctx.measureText(badge).width, bx = Math.min(w - tw - 4, Math.max(x1, 2));
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)"; ctx.fillRect(bx, 20, tw + 6, 12);
      ctx.fillStyle = "#2dd4bf"; ctx.fillText(badge, bx + 3, 29);
    }
    ctx.restore();
  }

  function drawPlayhead(ctx, w, h, progress, zoom, pan) {
    var cursorNorm = (progress - pan) / (1.0 / zoom);
    if (cursorNorm < 0 || cursorNorm > 1.0) return;
    ctx.save(); ctx.strokeStyle = "#f43f5e"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cursorNorm * w, 0); ctx.lineTo(cursorNorm * w, h); ctx.stroke();
    ctx.restore();
  }

  function drawFlatContactLoss(ctx, w, h) {
    ctx.save(); ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

    var text = "Pod not in contact. This is NOT absence of bowel activity.";
    ctx.font = "bold 13px sans-serif";
    var tw = ctx.measureText(text).width, bx = (w - tw) / 2 - 12, by = (h / 2) - 18;
    ctx.fillStyle = "rgba(153, 27, 27, 0.90)"; ctx.fillRect(bx, by, tw + 24, 34);
    ctx.strokeStyle = "#f87171"; ctx.lineWidth = 1; ctx.strokeRect(bx, by, tw + 24, 34);
    ctx.fillStyle = "#fee2e2"; ctx.textAlign = "center"; ctx.fillText(text, w / 2, by + 21);
    ctx.restore();
  }

  // Render discrete acquisition trend graph (one dot or step per acquisition window)
  function renderTrends(canvas, historyRecords, options) {
    if (!canvas) return [];
    options = options || {};

    var rangeHours = options.rangeHours || 24;
    var showBurst = !!options.showBurstOverlay, showSignal = !!options.showSignalOverlay;
    var selectedIdx = options.selectedWindowIndex;

    var width = canvas.clientWidth || 800, height = canvas.clientHeight || 260;
    var dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr; canvas.height = height * dpr;

    var ctx = canvas.getContext("2d"); ctx.scale(dpr, dpr);
    ctx.fillStyle = "#090d16"; ctx.fillRect(0, 0, width, height);

    var padL = 45, padR = showBurst ? 52 : 25, padT = 30, padB = 40;
    var gW = width - padL - padR, gH = height - padT - padB;

    ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 1; ctx.fillStyle = "#64748b";
    ctx.font = "10px sans-serif"; ctx.textAlign = "right";

    var yTicks = [0, 25, 50, 75, 100];
    for (var y = 0; y < yTicks.length; y++) {
      var py = padT + gH * (1.0 - yTicks[y] / 100.0);
      ctx.beginPath(); ctx.moveTo(padL, py); ctx.lineTo(padL + gW, py); ctx.stroke();
      ctx.fillStyle = "#64748b"; ctx.textAlign = "right";
      ctx.fillText(yTicks[y].toString(), padL - 8, py + 3);
      if (showBurst) {
        ctx.fillStyle = "#38bdf8"; ctx.textAlign = "left";
        ctx.fillText((yTicks[y] / 10).toFixed(1) + " bpm", padL + gW + 6, py + 3);
      }
    }

    var threshY = padT + gH * (1.0 - 25.0 / 100.0);
    ctx.save(); ctx.strokeStyle = "#f59e0b"; ctx.setLineDash([6, 4]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(padL, threshY); ctx.lineTo(padL + gW, threshY); ctx.stroke();
    ctx.fillStyle = "#f59e0b"; ctx.textAlign = "left";
    ctx.fillText("25 Demonstration Threshold (not clinical scale)", padL + 8, threshY - 6);
    ctx.restore();

    if (!historyRecords || historyRecords.length === 0) {
      ctx.fillStyle = "#475569"; ctx.textAlign = "center";
      ctx.fillText("No acquisition windows recorded yet", width / 2, height / 2);
      return [];
    }

    var totalWin = Math.round(rangeHours * 6);
    var visible = historyRecords.slice(-totalWin);
    var count = visible.length, clickTargets = [];

    for (var i = 0; i < count; i++) {
      var rec = visible[i], px = padL + (count > 1 ? (i / (count - 1)) : 0.5) * gW;
      if (rec.lost) {
        ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(px, padT + 5); ctx.lineTo(px, padT + gH); ctx.stroke();
        ctx.fillStyle = "#ef4444"; ctx.font = "9px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("LOST", px, padT + gH + 12);
        continue;
      }

      var idx = rec.activityIndex !== undefined ? rec.activityIndex : 0;
      var py = padT + gH * (1.0 - idx / 100.0);

      if (showBurst && rec.burstRate !== undefined) {
        var pyB = padT + gH * (1.0 - Math.max(0, Math.min(1, rec.burstRate / 10.0)));
        ctx.fillStyle = "#38bdf8"; ctx.fillRect(px - 2.5, pyB - 2.5, 5, 5);
      }
      if (showSignal && rec.signalQuality !== undefined) {
        var pyS = padT + gH * (1.0 - Math.max(0, Math.min(1, rec.signalQuality / 100.0)));
        ctx.fillStyle = "#a855f7"; ctx.beginPath(); ctx.arc(px, pyS, 2.5, 0, Math.PI * 2); ctx.fill();
      }

      ctx.beginPath(); ctx.arc(px, py, (selectedIdx === i) ? 6.0 : 4.0, 0, Math.PI * 2);
      ctx.fillStyle = (idx < 25) ? "#f59e0b" : "#14b8a6";
      ctx.fill();

      if (rec.isModelGenerated) {
        ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1; ctx.stroke();
      } else if (rec.synced) {
        ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 1.5; ctx.stroke();
      }

      clickTargets.push({ x: px, y: py, radius: 12, record: rec, index: i });
    }

    ctx.fillStyle = "#64748b"; ctx.font = "10px sans-serif"; ctx.textAlign = "center";
    if (visible.length > 0) {
      ctx.fillText(visible[0].timestamp || "Start", padL, height - 12);
      ctx.fillText(visible[visible.length - 1].timestamp || "Now", padL + gW, height - 12);
    }

    ctx.textAlign = "left"; ctx.fillStyle = "#14b8a6"; ctx.fillText("● Activity Index", padL, padT - 12);
    if (showBurst) { ctx.fillStyle = "#38bdf8"; ctx.fillText("■ Burst Rate (0-10)", padL + 120, padT - 12); }
    if (showSignal) { ctx.fillStyle = "#a855f7"; ctx.fillText("● Signal Quality", padL + 240, padT - 12); }

    return clickTargets;
  }

  window.Peristal.Charts = {
    renderWaveforms: renderWaveforms,
    renderTrends: renderTrends
  };
})();
