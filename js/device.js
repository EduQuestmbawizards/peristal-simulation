/**
 * Peristal Virtual Prototype - Device Simulation, BLE & Power Management
 * Simulates the wearable abdominal pod hardware: duty cycle (2 min listen / 8 min sleep),
 * virtual BLE packet streaming, packet loss, offline buffering, sync, and 225 mAh battery model.
 */

window.Peristal = window.Peristal || {};

(function() {
  // Battery consumption constants (clinical specifications for 225 mAh cell)
  var NOMINAL_BATTERY_MAH = 225.0;
  var I_SLEEP_MA = 0.05;      // 0.05 mA during 8 min sleep
  var I_LISTEN_DSP_MA = 2.8;  // 2.8 mA during 2 min listen + ADC + DSP
  var I_BLE_TX_MA = 5.3;      // 5.3 mA during BLE packet burst (~2 s)
  var I_SYNC_MA = 3.5;        // 3.5 mA during burst reconnection sync

  // Device operational states
  var STATES = {
    LISTENING: "LISTENING",
    SLEEPING: "SLEEPING",
    CONTACT_LOSS: "CONTACT_LOSS",
    OFFLINE_BUFFERING: "OFFLINE_BUFFERING",
    RECONNECTING: "RECONNECTING",
    SYNCING: "SYNCING"
  };

  /**
   * Device state constructor.
   */
  function createDevice() {
    var state = {
      currentState: STATES.SLEEPING,
      postOpHours: 36,
      postOpMinutes: 0,
      totalCycles: 0,
      currentSeq: 100,

      // Speed mode: 'demo' (20s listen / 20s sleep), 'fast' (3s listen / 3s sleep)
      speedMode: "demo",
      windowSec: 20, // 20s demo vs 120s clinical

      // Virtual BLE & Connectivity
      isConnected: true,
      packetLossPct: 0, // 0, 2, 5, 15
      lostPacketCount: 0,
      packetLog: [], // last 10 packets
      lastReceivedPacket: null,

      // Offline Buffer (limit: 24 hours = 144 cycles)
      offlineBuffer: [],
      maxBufferCapacity: 144,
      isSyncing: false,
      syncProgress: { current: 0, total: 0 },

      // Battery model
      batteryMahRemaining: NOMINAL_BATTERY_MAH * 0.94, // start at 94%
      batteryPct: 94,
      batteryOverride: null, // manual override if slider used
      accelerateDrain: false,

      // Duty cycle countdowns
      remainingListenSec: 0,
      remainingSleepSec: 0,

      // Callbacks
      onStateChange: null,
      onNewPacket: null,
      onSyncProgress: null
    };

    /**
     * Format current post-op clock as string e.g. "POH 36:20".
     */
    function getPohString() {
      var h = state.postOpHours;
      var m = state.postOpMinutes;
      return "POH " + h + ":" + (m < 10 ? "0" + m : m);
    }

    /**
     * Compute mAh consumed during one clinical 10-minute cycle.
     * Uses real clinical durations (8 min sleep, 2 min listen, 2 s BLE TX).
     */
    function calculateCycleDrainMah() {
      var sleepHours = 8.0 / 60.0;
      var listenHours = 2.0 / 60.0;
      var bleHours = 2.0 / 3600.0;

      var mAhSleep = I_SLEEP_MA * sleepHours;
      var mAhListen = I_LISTEN_DSP_MA * listenHours;
      var mAhBle = I_BLE_TX_MA * bleHours;

      var standardDrain = mAhSleep + mAhListen + mAhBle; // ~0.103 mAh
      if (state.accelerateDrain) {
        return standardDrain * 18.0; // accelerated demo drain (~1.8 mAh/cycle)
      }
      return standardDrain;
    }

    /**
     * Update battery level after a completed window cycle.
     */
    function updateBatteryDrain() {
      if (state.batteryOverride !== null) {
        state.batteryPct = state.batteryOverride;
        return;
      }
      var drain = calculateCycleDrainMah();
      state.batteryMahRemaining = Math.max(0, state.batteryMahRemaining - drain);
      state.batteryPct = Math.max(0, Math.round((state.batteryMahRemaining / NOMINAL_BATTERY_MAH) * 100));
    }

    /**
     * Get battery status label: NORMAL, LOW BATTERY (amber), CRITICAL (red).
     */
    function getBatteryStatus() {
      var pct = state.batteryPct;
      if (pct <= 10) return { level: "CRITICAL", class: "text-red-500", color: "#ef4444", notice: "CRITICAL BATTERY: recharge required" };
      if (pct <= 20) return { level: "LOW BATTERY", class: "text-amber-400", color: "#f59e0b", notice: "LOW BATTERY: pod needs charging soon" };
      return { level: "NORMAL", class: "text-emerald-400", color: "#10b981", notice: "Battery healthy" };
    }

    /**
     * Advance post-op clock by 10 simulated minutes.
     */
    function advancePostOpClock() {
      state.postOpMinutes += 10;
      if (state.postOpMinutes >= 60) {
        var addHours = Math.floor(state.postOpMinutes / 60);
        state.postOpHours += addHours;
        state.postOpMinutes = state.postOpMinutes % 60;
      }
      state.totalCycles++;
    }

    /**
     * Create summary telemetry packet.
     */
    function createPacket(scoreData, rawAudioLength) {
      state.currentSeq++;
      var flags = [];
      if (scoreData.contactQuality < 40) flags.push("CONTACT_LOSS");
      if (state.batteryPct <= 20) flags.push("LOW_BATTERY");
      if (!state.isConnected) flags.push("BUFFERED");

      var packet = {
        version: 1,
        seq: state.currentSeq,
        timestamp: getPohString(),
        postOpHourTotal: Number((state.postOpHours + state.postOpMinutes / 60.0).toFixed(2)),
        activityIndex: scoreData.activityIndex,
        burstRate: scoreData.burstRate,
        signalQuality: scoreData.signalQuality,
        contact: scoreData.contactQuality,
        batteryPct: state.batteryPct,
        batteryStatus: getBatteryStatus().level,
        flags: flags,
        synthetic: true
      };
      return packet;
    }

    /**
     * Process an acquisition window result.
     * Decides whether packet is transmitted immediately or buffered offline,
     * and handles simulated BLE packet loss.
     */
    function processWindowResult(scoreData, rawSamples) {
      updateBatteryDrain();
      advancePostOpClock();

      var packet = createPacket(scoreData, rawSamples ? rawSamples.length : 0);

      // Check contact loss condition & restore active listening when contact returns
      if (scoreData.contactQuality < 40) {
        state.currentState = STATES.CONTACT_LOSS;
      } else if (state.currentState === STATES.CONTACT_LOSS) {
        state.currentState = STATES.LISTENING;
        state.remainingListenSec = state.speedMode === "demo" ? 6 : 2;
      }

      if (!state.isConnected) {
        // Pod is offline: buffer locally
        state.currentState = STATES.OFFLINE_BUFFERING;
        if (state.offlineBuffer.length >= state.maxBufferCapacity) {
          // Drop oldest window summary
          state.offlineBuffer.shift();
        }
        state.offlineBuffer.push({
          packet: packet,
          scoreData: scoreData,
          hasAudio: rawSamples !== null
        });
        return { packet: packet, delivered: false, buffered: true };
      }

      // Check packet loss simulation
      var rng = window.Peristal.RNG;
      var isLost = false;
      if (state.packetLossPct > 0) {
        var lossChance = rng ? rng.random() * 100 : Math.random() * 100;
        if (lossChance < state.packetLossPct) {
          isLost = true;
          state.lostPacketCount++;
        }
      }

      if (isLost) {
        // Packet dropped over air
        state.packetLog.unshift({
          seq: packet.seq,
          timestamp: packet.timestamp,
          status: "LOST",
          synthetic: true
        });
        if (state.packetLog.length > 10) state.packetLog.pop();
        return { packet: packet, delivered: false, lost: true };
      }

      // Delivered successfully
      state.lastReceivedPacket = packet;
      state.packetLog.unshift(packet);
      if (state.packetLog.length > 10) state.packetLog.pop();

      return { packet: packet, delivered: true, lost: false };
    }

    /**
     * Disconnect virtual BLE connection.
     */
    function disconnect() {
      state.isConnected = false;
      state.currentState = STATES.OFFLINE_BUFFERING;
      if (state.onStateChange) state.onStateChange(state.currentState);
    }

    /**
     * Reconnect virtual BLE connection and sync buffered windows.
     */
    function reconnect(onProgress, onComplete) {
      if (state.isConnected) return;
      state.currentState = STATES.RECONNECTING;
      if (state.onStateChange) state.onStateChange(state.currentState);

      var totalToSync = state.offlineBuffer.length;
      if (totalToSync === 0) {
        state.isConnected = true;
        state.currentState = STATES.SLEEPING;
        if (state.onStateChange) state.onStateChange(state.currentState);
        if (onComplete) onComplete([]);
        return;
      }

      state.currentState = STATES.SYNCING;
      var syncedItems = [];
      var idx = 0;

      // Small async interval to show "Syncing X/Y..." in UI
      var syncInterval = setInterval(function() {
        if (idx < totalToSync) {
          var item = state.offlineBuffer[idx];
          item.packet.synced = true;
          syncedItems.push(item);
          idx++;
          state.syncProgress = { current: idx, total: totalToSync };
          if (onProgress) onProgress(idx, totalToSync);
        } else {
          clearInterval(syncInterval);
          state.offlineBuffer = [];
          state.isConnected = true;
          state.currentState = STATES.SLEEPING;
          if (state.onStateChange) state.onStateChange(state.currentState);
          if (onComplete) onComplete(syncedItems);
        }
      }, 70);
    }

    /**
     * Reset device state to initial prototype defaults.
     */
    function reset() {
      state.currentState = STATES.SLEEPING;
      state.postOpHours = 36;
      state.postOpMinutes = 0;
      state.totalCycles = 0;
      state.currentSeq = 100;
      state.isConnected = true;
      state.packetLossPct = 0;
      state.lostPacketCount = 0;
      state.packetLog = [];
      state.lastReceivedPacket = null;
      state.offlineBuffer = [];
      state.batteryMahRemaining = NOMINAL_BATTERY_MAH * 0.94;
      state.batteryPct = 94;
      state.batteryOverride = null;
      state.accelerateDrain = false;
      state.remainingListenSec = 0;
      state.remainingSleepSec = 0;
    }

    return {
      state: state,
      getPohString: getPohString,
      getBatteryStatus: getBatteryStatus,
      updateBatteryDrain: updateBatteryDrain,
      processWindowResult: processWindowResult,
      disconnect: disconnect,
      reconnect: reconnect,
      reset: reset,
      advancePostOpClock: advancePostOpClock
    };
  }

  // Export to global namespace
  window.Peristal.Device = {
    STATES: STATES,
    NOMINAL_BATTERY_MAH: NOMINAL_BATTERY_MAH,
    createDevice: createDevice
  };
})();
