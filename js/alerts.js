/**
 * Peristal Virtual Prototype - Alert Engine
 * Evaluates window validity, tracks consecutive low-activity windows with hysteresis,
 * enforces contact loss precedence, and maintains structured alert history.
 * Mandatory wording: "Pattern demonstrated: sustained low simulated acoustic activity"
 */

window.Peristal = window.Peristal || {};

(function() {
  /**
   * Alert engine constructor.
   */
  function createAlertEngine() {
    var state = {
      isLowActivityAlertActive: false,
      consecutiveLowCount: 0,
      lowActivityTriggerWindows: [], // store exact 3 triggering windows
      consecutiveClearCount: 0,

      contactLossActive: false,
      signalUnreliableActive: false,

      activeAlerts: [],
      alertHistory: []
    };

    /**
     * Check if a window meets validation criteria:
     * contact >= 60 AND signalQuality >= 50.
     */
    function isWindowValid(scoreData) {
      if (!scoreData) return false;
      var contact = scoreData.contactQuality !== undefined ? scoreData.contactQuality : 0;
      var sq = scoreData.signalQuality !== undefined ? scoreData.signalQuality : 0;
      return contact >= 60 && sq >= 50;
    }

    /**
     * Process a window evaluation.
     * @param {Object} windowRecord - { timestamp, scoreData, packet }
     * @returns {Object} Alert evaluation result
     */
    function evaluateWindow(windowRecord) {
      var scoreData = windowRecord.scoreData;
      var timestamp = windowRecord.timestamp || "POH --:--";
      var contact = scoreData.contactQuality;
      var signalQuality = scoreData.signalQuality;
      var index = scoreData.activityIndex;

      var events = [];

      // 1. Check Contact Loss Precedence
      if (contact < 40) {
        state.contactLossActive = true;
        // Low activity evaluation is suspended; do not evaluate low activity
        return {
          status: "CONTACT_LOSS",
          notice: "Pod not in contact. This is NOT absence of bowel activity.",
          activeAlerts: state.activeAlerts,
          synthetic: true
        };
      } else {
        state.contactLossActive = false;
      }

      // 2. Check Signal Quality
      if (signalQuality < 50) {
        state.signalUnreliableActive = true;
      } else {
        state.signalUnreliableActive = false;
      }

      // 3. Validity Check
      var valid = isWindowValid(scoreData);

      // Window record summary
      var summaryItem = {
        timestamp: timestamp,
        activityIndex: index,
        contactQuality: contact,
        signalQuality: signalQuality,
        valid: valid,
        synthetic: true
      };

      if (!valid) {
        // "Invalid windows neither count nor reset the counter."
        return {
          status: state.signalUnreliableActive ? "SIGNAL_UNRELIABLE" : "INVALID_WINDOW",
          notice: state.signalUnreliableActive ? "SIGNAL UNRELIABLE: high interference or low contact" : "Window invalid",
          activeAlerts: state.activeAlerts,
          synthetic: true
        };
      }

      // 4. Low Activity Trigger & Hysteresis Logic
      if (!state.isLowActivityAlertActive) {
        // We are currently monitoring for trigger
        if (index < 25) {
          state.consecutiveLowCount++;
          state.lowActivityTriggerWindows.push(summaryItem);

          if (state.consecutiveLowCount >= 3) {
            // TRIGGER ALERT
            state.isLowActivityAlertActive = true;
            state.consecutiveClearCount = 0;

            var newAlert = {
              id: "ALT-" + (state.alertHistory.length + 101),
              type: "LOW_ACTIVITY",
              severity: "ATTENTION",
              timestamp: timestamp,
              title: "Pattern demonstrated: sustained low simulated acoustic activity",
              reason: "Synthetic Activity Index < 25 for 3 consecutive valid windows",
              triggerWindows: state.lowActivityTriggerWindows.slice(-3),
              acknowledged: false,
              cleared: false,
              disclaimer: "Synthetic demonstration alert, not a medical diagnosis.",
              synthetic: true
            };

            state.activeAlerts.push(newAlert);
            state.alertHistory.unshift(newAlert);
            events.push({ type: "TRIGGERED", alert: newAlert });
          }
        } else {
          // Index >= 25 on a valid window resets the trigger counter
          state.consecutiveLowCount = 0;
          state.lowActivityTriggerWindows = [];
        }
      } else {
        // Alert is currently active: check hysteresis clearing condition
        // "Clears only when index > 35 for 2 consecutive valid windows"
        if (index > 35) {
          state.consecutiveClearCount++;
          if (state.consecutiveClearCount >= 2) {
            // CLEAR ALERT
            state.isLowActivityAlertActive = false;
            state.consecutiveLowCount = 0;
            state.lowActivityTriggerWindows = [];
            state.consecutiveClearCount = 0;

            // Mark active alert as cleared
            for (var a = 0; a < state.activeAlerts.length; a++) {
              if (state.activeAlerts[a].type === "LOW_ACTIVITY") {
                state.activeAlerts[a].cleared = true;
                state.activeAlerts[a].clearedTimestamp = timestamp;
                events.push({ type: "CLEARED", alert: state.activeAlerts[a] });
              }
            }
            state.activeAlerts = state.activeAlerts.filter(function(item) {
              return !item.cleared;
            });
          }
        } else {
          // Valid window but index <= 35: reset clear counter (prevents chattering)
          state.consecutiveClearCount = 0;
        }
      }

      return {
        status: state.isLowActivityAlertActive ? "ALERT_ACTIVE" : "NORMAL",
        isLowActivityAlertActive: state.isLowActivityAlertActive,
        activeAlerts: state.activeAlerts,
        events: events,
        synthetic: true
      };
    }

    /**
     * Acknowledge an active alert by ID.
     */
    function acknowledgeAlert(alertId) {
      for (var i = 0; i < state.activeAlerts.length; i++) {
        if (state.activeAlerts[i].id === alertId) {
          state.activeAlerts[i].acknowledged = true;
          return true;
        }
      }
      return false;
    }

    /**
     * Reset alert engine to fresh baseline.
     */
    function reset() {
      state.isLowActivityAlertActive = false;
      state.consecutiveLowCount = 0;
      state.lowActivityTriggerWindows = [];
      state.consecutiveClearCount = 0;
      state.contactLossActive = false;
      state.signalUnreliableActive = false;
      state.activeAlerts = [];
      state.alertHistory = [];
    }

    return {
      state: state,
      isWindowValid: isWindowValid,
      evaluateWindow: evaluateWindow,
      acknowledgeAlert: acknowledgeAlert,
      reset: reset
    };
  }

  // Export to global namespace
  window.Peristal.Alerts = {
    createAlertEngine: createAlertEngine
  };
})();
