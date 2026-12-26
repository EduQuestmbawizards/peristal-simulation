/**
 * Peristal Virtual Prototype - UI Component Controller
 * Manages tab switching, monitor status strip, signal-chain diagram animation,
 * patient ward cards, simulator controls, and interactive modal dialogs.
 */

window.Peristal = window.Peristal || {};

(function() {
  var activeTab = "ward";

  /**
   * Switch active tab.
   */
  function setTab(tabId) {
    activeTab = tabId;
    var tabContents = document.querySelectorAll(".tab-content");
    for (var i = 0; i < tabContents.length; i++) {
      tabContents[i].classList.add("hidden");
    }
    var activeEl = document.getElementById("tab-" + tabId);
    if (activeEl) {
      activeEl.classList.remove("hidden");
    }

    // Update nav tab highlights
    var navButtons = document.querySelectorAll(".nav-tab-btn");
    for (var j = 0; j < navButtons.length; j++) {
      var btn = navButtons[j];
      var target = btn.getAttribute("data-tab");
      if (target === tabId) {
        btn.classList.add("bg-teal-600/30", "text-teal-300", "border-teal-500");
        btn.classList.remove("text-slate-400", "border-transparent");
      } else {
        btn.classList.remove("bg-teal-600/30", "text-teal-300", "border-teal-500");
        btn.classList.add("text-slate-400", "border-transparent");
      }
    }

    // Trigger canvas redraw or lazy 3D init when entering tabs
    if (window.Peristal.App) {
      if (tabId === "monitor") window.Peristal.App.refreshWaveforms();
      if (tabId === "trends") window.Peristal.App.refreshTrends();
    }
    if (tabId === "patient" && window.Peristal.Patient3D) {
      if (!window.Peristal.Patient3D.isInitialized()) {
        var pEl = document.getElementById("patient-3d-container");
        if (pEl) window.Peristal.Patient3D.init(pEl);
      } else if (window.Peristal.Patient3D.resize) {
        window.Peristal.Patient3D.resize();
      }
    }
    if (tabId === "pod" && window.Peristal.Pod3D && window.Peristal.Pod3D.resize) {
      window.Peristal.Pod3D.resize();
    }
    if (tabId === "validation" && window.Peristal.onValidationTabOpen) {
      window.Peristal.onValidationTabOpen();
    }
    if (tabId === "simulator" && window.Peristal.onSimulatorTabOpen) {
      window.Peristal.onSimulatorTabOpen();
    }
    if (tabId === "report" && window.Peristal.onReportTabOpen) {
      window.Peristal.onReportTabOpen();
    }
  }

  /**
   * Update the live monitor top status strip.
   */
  function updateStatusStrip(device, scoreData) {
    var state = device.state;
    var connEl = document.getElementById("strip-connection");
    var contactEl = document.getElementById("strip-contact");
    var batteryEl = document.getElementById("strip-battery");
    var stateEl = document.getElementById("strip-state");
    var ledEl = document.getElementById("pod-led");

    // Connection badge
    if (connEl) {
      if (state.isConnected) {
        connEl.innerHTML = '<span class="inline-block w-2 h-2 rounded-full bg-emerald-400 mr-1.5 animate-pulse"></span>CONNECTED';
        connEl.className = "px-2 py-0.5 rounded text-xs font-semibold bg-emerald-950/70 text-emerald-300 border border-emerald-600/50 flex items-center";
      } else {
        connEl.innerHTML = '<span class="inline-block w-2 h-2 rounded-full bg-rose-500 mr-1.5"></span>OFFLINE';
        connEl.className = "px-2 py-0.5 rounded text-xs font-semibold bg-rose-950/70 text-rose-300 border border-rose-600/50 flex items-center";
      }
    }

    // Contact badge
    if (contactEl) {
      var cq = scoreData ? scoreData.contactQuality : 95;
      if (cq < 40) {
        contactEl.innerHTML = 'CONTACT: ' + cq + '% (LOSS)';
        contactEl.className = "px-2 py-0.5 rounded text-xs font-semibold bg-rose-950/80 text-rose-300 border border-rose-500";
      } else {
        contactEl.innerHTML = 'CONTACT: ' + cq + '%';
        contactEl.className = "px-2 py-0.5 rounded text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700";
      }
    }

    // Battery badge
    if (batteryEl) {
      var batStatus = device.getBatteryStatus();
      batteryEl.innerHTML = 'BATTERY: ' + state.batteryPct + '% (' + batStatus.level + ')';
      batteryEl.className = "px-2 py-0.5 rounded text-xs font-semibold border " +
        (state.batteryPct <= 10 ? "bg-red-950/80 text-red-300 border-red-500" :
         (state.batteryPct <= 20 ? "bg-amber-950/80 text-amber-300 border-amber-500" :
          "bg-slate-800 text-emerald-400 border-slate-700"));
    }

    // Operational State countdown & LED
    if (stateEl) {
      if (state.currentState === "LISTENING") {
        stateEl.innerHTML = '<span class="text-teal-300 font-mono">LISTENING ' + formatSec(state.remainingListenSec) + ' remaining</span>';
      } else if (state.currentState === "SLEEPING") {
        stateEl.innerHTML = '<span class="text-slate-400 font-mono">SLEEPING, next listen in ' + formatSec(state.remainingSleepSec) + '</span>';
      } else if (state.currentState === "CONTACT_LOSS") {
        stateEl.innerHTML = '<span class="text-rose-400 font-bold">CONTACT LOSS</span>';
      } else if (state.currentState === "SYNCING") {
        stateEl.innerHTML = '<span class="text-blue-300 font-semibold animate-pulse">Syncing ' + state.syncProgress.current + '/' + state.syncProgress.total + ' windows...</span>';
      } else if (state.currentState === "OFFLINE_BUFFERING") {
        stateEl.innerHTML = '<span class="text-amber-400 font-semibold">OFFLINE (Buffered: ' + state.offlineBuffer.length + ')</span>';
      }
    }

    // Pod LED SVG color
    if (ledEl) {
      if (state.batteryPct <= 20) {
        ledEl.setAttribute("fill", "#f59e0b"); // amber when low battery
      } else if (state.currentState === "LISTENING") {
        ledEl.setAttribute("fill", "#10b981"); // green while listening
      } else {
        ledEl.setAttribute("fill", "#1e293b"); // dark when sleeping/idle
      }
    }
  }

  function formatSec(s) {
    s = Math.max(0, Math.floor(s || 0));
    var m = Math.floor(s / 60);
    var rem = s % 60;
    return (m < 10 ? "0" + m : m) + ":" + (rem < 10 ? "0" + rem : rem);
  }

  /**
   * Update metric cards on the Live Monitor tab.
   */
  function updateMetricCards(scoreData) {
    if (!scoreData) return;

    var indexEl = document.getElementById("metric-index");
    var rateEl = document.getElementById("metric-rate");
    var rhythmEl = document.getElementById("metric-rhythm");
    var sqEl = document.getElementById("metric-sq");

    if (indexEl) {
      indexEl.textContent = scoreData.activityIndex;
      indexEl.className = "text-4xl font-bold font-mono " +
        (scoreData.activityIndex < 25 ? "text-amber-400" : "text-teal-400");
    }
    if (rateEl) {
      rateEl.textContent = scoreData.burstRate.toFixed(1) + " bpm";
    }
    if (rhythmEl) {
      rhythmEl.textContent = scoreData.rhythmScore + " / 100";
    }
    if (sqEl) {
      sqEl.textContent = scoreData.signalQuality + "%";
      sqEl.className = "text-2xl font-bold font-mono " +
        (scoreData.signalQuality < 50 ? "text-rose-400" : "text-slate-200");
    }
  }

  /**
   * Animate signal chain diagram stage highlight.
   */
  function highlightSignalStage(stageId) {
    var stages = document.querySelectorAll(".signal-stage");
    for (var i = 0; i < stages.length; i++) {
      var s = stages[i];
      if (s.getAttribute("data-stage") === stageId) {
        s.classList.add("bg-teal-500", "text-slate-950", "ring-2", "ring-teal-300");
        s.classList.remove("bg-slate-800", "text-slate-300");
      } else {
        s.classList.remove("bg-teal-500", "text-slate-950", "ring-2", "ring-teal-300");
        s.classList.add("bg-slate-800", "text-slate-300");
      }
    }
  }

  // Export to global namespace
  window.Peristal.UI = {
    setTab: setTab,
    updateStatusStrip: updateStatusStrip,
    updateMetricCards: updateMetricCards,
    highlightSignalStage: highlightSignalStage
  };
})();
