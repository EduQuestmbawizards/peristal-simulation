# Peristal Virtual Prototype — Complete Frontend Walkthrough & Video Script Reference

**Purpose of This Document:**  
This guide explains **every single page, tab, button, slider, and interactive control** in the Peristal simulation website in simple English. For each section, you will see:
1. **What Opens on Screen (Screenshot)**
2. **Exact Operation When Clicked**
3. **Why It Is Used in Our Peristal Simulation** (so students can easily write their screen-recording narration script).

---

## Table of Contents
- [Page 1: Main Simulation Dashboard (`index.html`)](#page-1-main-simulation-dashboard-indexhtml)
  - [Top Navigation Bar & Global Buttons](#top-navigation-bar--global-buttons)
  - [Tab 1: Ward View](#tab-1-ward-view)
  - [Tab 2: 3D Patient](#tab-2-3d-patient)
  - [Tab 3: Live Monitor](#tab-3-live-monitor)
  - [Tab 4: Trends](#tab-4-trends)
  - [Tab 5: Workflow (15)](#tab-5-workflow-15)
  - [Tab 6: Alerts](#tab-6-alerts)
  - [Tab 7: Simulator & Signal](#tab-7-simulator--signal)
  - [Tab 8: Pod 3D](#tab-8-pod-3d)
  - [Tab 9: Validation Lab](#tab-9-validation-lab)
  - [Tab 10: Report](#tab-10-report)
- [Page 2: 3-Minute Guided Judges Demo (`demo.html`)](#page-2-3-minute-guided-judges-demo-demohtml)
- [Page 3: 14 Automated Self-Tests (`tests.html`)](#page-3-14-automated-self-tests-testshtml)
- [Recommended Screen-Recording Order for Students](#recommended-screen-recording-order-for-students)

---

## Page 1: Main Simulation Dashboard (`index.html`)

### Top Navigation Bar & Global Buttons

| Button | What Happens When Clicked | Why Used in Our Simulation |
|---|---|---|
| **10 Tab Buttons** (`Ward View` … `Report`) | Hides the current tab and displays the selected screen. Automatically resizes 3D Three.js views and redraws charts when entering them. | Lets clinicians, judges, and engineers switch smoothly between ward overview, 3D anatomy, live waveforms, and testing. |
| **`▶ Judges Demo`** | Opens `demo.html` — a 3-minute, 9-scene automated guided presentation. | Gives competition judges a hands-free overview of the entire concept. |
| **`🧪 Self-Tests`** | Opens `tests.html` — runs 14 automated software verification tests. | Proves that the math, DSP filter, BLE buffer, and alert rules work accurately. |
| **`Reset`** | Calls `App.resetDemo()`: resets PRNG seed to `42`, battery to `94%`, BLE to `Connected`, clears all alerts, rebuilds 24h model history, and restarts the duty-cycle timer. | Quickly restores a clean starting state before or during a live recording. |

---

### Tab 1: Ward View

![Ward View](screenshots/01-ward-view.png)

- **What You See:** Surgical Ward 4B displaying **4 simulated patient pods**:
  - **`DEMO-004` (Bed 12 — `LIVE PIPELINE`):** Driven in real time by the JavaScript simulation engine. Every time a listening window finishes, its Activity Index, Burst Rate, Contact %, Battery %, and BLE Link update live.
  - **`DEMO-001`, `DEMO-002`, `DEMO-003` (`model-generated`):** Static comparison cards representing a normal patient (`72`), a low-activity attention patient (`18`), and an offline/stale patient (`52`).
- **Buttons & Operations:**
  - **`All (4)` / `Normal (2)` / `Attention (1)` / `Offline (1)` Filter Chips:** Filters `.ward-card` elements by `data-status` so nurses can focus only on patients needing attention or offline pods.
  - **`Open Patient Monitor →` / `Open Patient`:** Switches directly to **Tab 3 (`Live Monitor`)** to inspect the patient's waveforms and pod telemetry.
- **Why Used in Simulation:** Demonstrates how one hospital tablet dashboard can monitor an entire post-op surgical ward at a glance instead of checking patients one by one.

---

### Tab 2: 3D Patient

![3D Patient Transparent](screenshots/02-patient3d-transparent.png)

- **What You See:** An illustrative full-body 3D human patient lying supine on a hospital bed with side rails, pillow, midline surgical dressing, ribcage, colon, coiled small intestines, the Peristal pod on the Right Lower Quadrant (RLQ), and a bedside monitoring tablet with animated blue BLE packets flying from the pod to the tablet.
- **Buttons & Operations:**
  - **View Mode Buttons:**
    - **`External`:** Makes skin solid (`opacity: 0.97`) and hides internal organs to show external bedside appearance.
    - **`Anatomical`:** Makes torso very faint (`opacity: 0.14`) so ribcage, colon, and small intestines stand out clearly.
    - **`Transparent`** *(Default)*: Balanced translucent torso (`opacity: 0.34`) showing organs, acoustic propagation waves, and external pod together.
    - **`Acoustic Propagation`:** Highlights concentric teal sound rings rising from the small intestines through abdominal tissue to the piezo pod.
  - **Camera Preset Buttons:**
    - **`Bedside`:** Smoothly moves camera to full bedside 3/4 view.
    - **`Abdomen Close-Up`:** Smoothly zooms camera directly onto the surgical dressing, intestines, and Peristal pod.
    - **`Top-Down`:** Moves camera overhead for anatomical quadrant alignment.
  - **Placement Test Buttons:**
    - **`Place on RLQ (Valid)`:** Seats pod on intact RLQ skin, sets Contact to `95%`, green contact ring pulses, telemetry strip shows `RLQ (Optimal)`.
    - **`Place on Dressing (Fault)`:** Moves pod directly onto the midline surgical dressing, drops Contact to `25%`, turns contact ring **red**, and updates telemetry strip to `On Dressing (Fault)`.

![3D Patient Abdomen Close-Up & Dressing Fault](screenshots/03-patient3d-closeup-fault.png)

- **Live Telemetry Strip (Below 3D Canvas):** Shows real-time `Live Index`, `Burst Rate`, `Skin Contact`, and `Pod Placement` synchronized with `window.Peristal.App`.
- **Why Used in Simulation:** Visually proves where the pod sits relative to a surgical incision, how breathing (`0.25 Hz`) and heartbeat (`1.2 Hz`) create background vibrations, and how bowel sound waves travel to the sensor.

---

### Tab 3: Live Monitor

![Live Monitor Normal](screenshots/04-live-monitor.png)

- **What You See:**
  - **Top Status Strip:** Shows `POD P-0042`, Pod LED (green when `LISTENING`, amber when battery `≤20%`, dark when `SLEEPING`), countdown timer (`6s LISTENING / 24s SLEEPING` in Demo mode — 20%/80% duty cycle), `CONNECTED/OFFLINE`, `CONTACT %`, and `BATTERY %`.
  - **4 Metric Cards:** `Activity Index` (0–100), `Burst Rate` (bpm), `Rhythm Regularity` (0–100), and `Signal Quality` (%).
  - **Dual Shared-Time-Axis Waveforms:**
    - **Top Canvas (`RAW 12-bit ADC` — Grey):** Unfiltered 8000 Hz signal containing bowel bursts + regular heartbeat spikes + breathing + noise.
    - **Bottom Canvas (`FILTERED 200-1000 Hz` — Bold Teal):** 4th-order Butterworth bandpass filtered signal with `<180 Hz` heartbeat/breathing removed and translucent cyan boxes highlighting every detected burst (`BURST #1 • 120ms`).
- **Buttons & Operations:**
  - **`▶ Play Raw`:** Plays the unfiltered 8000 Hz waveform through Web Audio API (with RMS normalization & soft-limiting) and moves a red playhead across both graphs.
  - **`▶ Play Filtered`:** Plays the 200–1000 Hz filtered waveform and fires frequency-matched acoustic cues when crossing each detected burst.
  - **`⏸ Pause`:** Immediately stops Web Audio playback and resets the playhead.
  - **`🔍 +` / `🔍 -`:** Zooms the shared time axis in (up to `4x`) or out (back to `1x`) to inspect individual burst shapes.
  - **`+ Inject Noise`:** Toggles Environmental Noise between `10%` and `70%` and immediately processes a new window so viewers see how noise affects RAW vs. Filtered signals.
  - **`Simulate Contact Loss` / `Restore Contact`:** Toggles Contact Quality between `20%` and `95%`. When `<40%`, both canvases turn into a flat red line displaying `"Pod not in contact. This is NOT absence of bowel activity."` and pod state changes to `CONTACT LOSS`. Clicking again restores `95%` contact and `LISTENING` state.

![Live Monitor Contact Loss](screenshots/05-live-monitor-contact-loss.png)

- **Why Used in Simulation:** Demonstrates the core DSP engineering — proving our filter removes heart/breathing rumble, isolates bowel bursts, lets users hear the difference, and prevents false low-motility readings when skin contact is lost.

---

### Tab 4: Trends

![Motility Trends](screenshots/06-trends.png)

- **What You See:** Discrete acquisition scatter plot over post-operative hours (`POH`), with:
  - **Left Y-Axis (`0–100`):** Activity Index & Signal Quality.
  - **Right Y-Axis (`0.0–10.0 bpm` in Blue):** Burst Rate scale.
  - **Amber Dashed Line (`25 Demonstration Threshold`):** Visual reference line for low-activity alerting.
  - **Discrete Dots (No Continuous Line Through Sleep):** Teal dots = Active (`≥25`), Amber dots = Low Activity (`<25`), Grey-outlined dots = Model-generated 24h baseline history, Solid dots = Live simulated windows, Red `LOST` vertical marker = Dropped BLE packet.
- **Buttons & Controls:**
  - **Time Range Dropdown (`Past 6 Hours`, `12 Hours`, `24 Hours`, `5 Days / 120h`):** Slices the visible history window (`rangeHours × 6` windows).
  - **`Burst Rate` Checkbox:** Shows/hides blue square burst-rate points and the right-hand `bpm` Y-axis.
  - **`Signal Quality` Checkbox:** Shows/hides purple signal-quality dots (`0–100%`).
  - **Click / Tap Any Dot:** Opens a floating detail popover showing that exact window's `POH timestamp`, `Activity Index`, `Burst Rate`, and `Signal Quality`.
- **Why Used in Simulation:** Shows clinicians long-term recovery trends honestly without fabricating interpolated lines during the 8-minute sleep intervals.

---

### Tab 5: Workflow (15)

![Workflow 15 Steps](screenshots/07-workflow.png)

- **What You See:** A 15-step interactive hospital checklist (`Step 1: Register Synthetic Patient` through `Step 15: Generate Session Report`) synchronized with the live simulator.
- **Buttons & Operations:**
  - **Individual Step Action Buttons** (e.g., `Load DEMO-004`, `Open 3D Patient`, `Activate Normal`, `Run Low Activity`, `Inspect 3 Windows`, `Open Report`): Marks the step complete (`✓` in teal) and automatically triggers the corresponding tab or scenario in the live app!
  - **`Restart Workflow`:** Clears all checkmarks so you can walk through the clinical story again from Step 1.
- **Why Used in Simulation:** Provides a clear, repeatable clinical story showing how a nurse sets up the pod, verifies contact, monitors trends, reviews an alert, and prints a report.

---

### Tab 6: Alerts

![Alerts Active](screenshots/08-alerts-active.png)

- **What You See:**
  - **Active Notifications:** Displays active alerts when `Activity Index < 25` for **3 consecutive VALID windows** (`Contact ≥ 60%` and `Signal Quality ≥ 50%`). Shows the exact 3 triggering windows (e.g., `POH 36:20 (idx 0) → POH 36:30 (idx 0) → POH 36:40 (idx 0)`) and uses strictly non-diagnostic wording: *"Pattern demonstrated: sustained low simulated acoustic activity"*.
  - **Alert Audit History:** Table logging all triggered and cleared alerts.
- **Buttons & Operations:**
  - **`Acknowledge`:** Marks the active alert as reviewed (`✓ Acknowledged`) by the clinician.
- **Why Used in Simulation:** Demonstrates intelligent, anti-chattering surveillance alerting — requiring 3 valid windows to trigger, suspending during contact loss, and requiring 2 consecutive windows `> 35` to clear.

---

### Tab 7: Simulator & Signal

![Simulator & Signal](screenshots/09-simulator-signal.png)

- **What You See:** The complete engineering control panel divided into:
  1. **Top Panel — 12-Stage Interactive Signal Journey:** Buttons `1. Intestinal Acoustic Event` through `12. Clinician Review & Report`. Clicking any stage updates the 5-box inspector below (`Enters Stage`, `Processing`, `Live Output`, `Why Required`, `Limitations`) with live numbers from the current window.
  2. **Column 1 — 10 Simulation Scenarios & Controls:**
     - `1. Normal Activity` (~6 bpm)
     - `2. Post-op Recovery` (1→7 bpm over 72h)
     - `3. Low Activity (<25)` (~0.5 bpm, weak bursts so index stays `<25`)
     - `4. Noisy Ward` (70% noise + speech + pump + motion)
     - `5. Patient Movement` (motion artifacts)
     - `6. Poor Contact` (`25%` contact → `CONTACT_LOSS`)
     - `7. Low Battery (16%)` (triggers amber `LOW BATTERY`)
     - `8. BLE Disconnect` (sets link offline)
     - `9. Offline Buffering` (disconnects & buffers 4 windows locally)
     - `10. Reconnect & Sync` (reconnects & syncs buffered windows chronologically)
     - **`Step 1` / `Step 3`:** Immediately processes 1 or 3 acquisition windows without waiting for the countdown timer.
     - **`⏸ Pause` / `▶ Resume`:** Pauses or resumes the automatic duty-cycle timer.
     - **`Demo (6s/24s)` / `Fast (2s/8s)`:** Switches wall-clock duty-cycle speed (both maintain exact 20% listen / 80% sleep ratio).
     - **`Window Length` (`20 s Demo` / `120 s Clinical`)** & **`PRNG Seed` (`42`):** Controls window duration and deterministic random seed.
  3. **Column 2 — Acoustic & Sensor Parameters:**
     - Sliders: `Burst Rate` (0–12 bpm), `Environmental Noise` (0–100%), `Contact Quality` (0–100%), `Sensor Front End Gain` (+8 to +32 dB).
     - Checkboxes: `Speech` (100–3000 Hz formants), `Pump Hum` (120 Hz + harmonics), `Motion` (<250 Hz swings + clicks), `Fast Drain` (18× accelerated battery discharge).
  4. **Column 3 — Device Hardware & BLE:**
     - **`Disconnect BLE` / `Reconnect & Sync`:** Simulates link drop, local flash buffering (up to 24h), and chronological sync.
     - **`Cycle Battery`:** Cycles battery override between Normal → `18% (LOW)` → `8% (CRITICAL)`.
     - **`Packet Loss Rate` (`0% / 2% / 5% / 15%`):** Simulates wireless packet drops with sequence gaps.
     - **Detection Check vs. Synthetic Ground Truth:** Displays live `TP`, `FN`, `FP`, and `Recall %`.
     - **Virtual BLE Packet Log (Last 10):** Live table of `#seq`, `POH Time`, `Idx`, and `OK` / `LOST`.
- **Why Used in Simulation:** Lets engineers and judges stress-test every edge case (noisy wards, dropped BLE, low battery, poor contact) and inspect every stage of the signal pipeline.

---

### Tab 8: Pod 3D

![Pod 3D Exploded](screenshots/10-pod3d-exploded.png)

- **What You See:**
  - **Left Panel — Interactive 3D Pod Explorer (`40 mm × 9 mm Proposed`):** Detailed multi-part Three.js model with PCB ICs, gold 2.4 GHz antenna, CR2032 cell + clip, brass + PZT piezo disc, hollow hydrogel ring, and silicone skirt.
  - **Right Panel — 2D Abdominal Placement Validator:** Draggable pod disc over an abdomen diagram with midline surgical dressing and RLQ target zone.
- **Buttons & Operations:**
  - **5 View Mode Buttons:**
    - **`Assembled`:** Compact wearable form factor.
    - **`Exploded`:** Separates all 8 internal layers vertically.
    - **`Transparent`:** Makes outer shell & skirt translucent to reveal internal electronics.
    - **`Cross-Section`:** Cuts a 135° wedge out of the pod (`thetaLength = 1.35π`) to show internal layer stacking.

![Pod 3D Cross-Section](screenshots/11-pod3d-cross-section.png)

    - **`On Patient`:** Shows pod seated on a skin surface grid.
  - **8 Layer Pills (`1. Top Shell` … `8. Silicone Sealing Skirt`) & 3D Click:** Highlights the chosen layer in 3D and updates the spec card below with `Dimensions`, `Material`, `Signal Role`, and `Description`.
  - **2D Drag-and-Drop Pod:** Dragging over the `SURGICAL DRESSING` turns the border red with a suboptimal-coupling warning; dragging into `RLQ (Target)` shows a green optimal-coupling confirmation (and syncs with the 3D Patient tab).
- **Why Used in Simulation:** Explains the physical mechanical/electronic stack of the proposed wearable pod and teaches proper bedside placement.

---

### Tab 9: Validation Lab

![Validation Lab](screenshots/12-validation-lab.png)

- **What You See:**
  - **Left Plot:** Butterworth 200–1000 Hz frequency response curve (`50 Hz` to `2500 Hz` attenuation in dB, with `-20 dB` target dashed line).
  - **Right Plot:** Live frequency spectrum comparing `RAW` (grey bars) vs. `Filtered` (teal bars) for the active window.
  - **Verification Table:** 6 live software tests (`Deterministic PRNG`, `Butterworth Attenuation`, `Synthetic Event Detection`, `Contact Loss Precedence`, `Battery & Offline Buffer`, `3-Window Trigger & Hysteresis`).
- **Buttons & Operations:**
  - **`▶ Run Live Verification`:** Re-computes both graphs and re-runs all 6 tests live in the browser.
  - **`⬇ Export CSV` / `⬇ Export JSON`:** Downloads `peristal-software-validation.csv` or `.json` containing the live test results and current metrics.
  - **`Full 14-Test Suite ↗`:** Opens `tests.html` in a new tab.
- **Why Used in Simulation:** Proves the DSP filter and alert algorithms mathematically on synthetic signals while clearly noting that physical bench and clinical validation are future phases.

---

### Tab 10: Report

![Clinical Report](screenshots/13-clinical-report.png)

- **What You See:** A clean white, print-ready **Peristal Acoustic Surveillance Report** populated dynamically with live values from `DEMO-004` (`POH timestamp`, `Activity Index`, `Burst Rate`, `Contact Quality`, `Battery & BLE Loss`, and non-diagnostic pattern summary).
- **Buttons & Operations:**
  - **`🖨️ Print / Save PDF`:** Triggers `window.print()` with `@media print` CSS that hides navigation/sidebars and prints only the formatted clinical report.
- **Why Used in Simulation:** Demonstrates the final clinician-facing output of a monitoring session.

---

## Page 2: 3-Minute Guided Judges Demo (`demo.html`)

![Guided Judges Demo](screenshots/14-guided-demo.png)

- **What You See:** A simplified, distraction-free 9-scene presentation player (~3 minutes total, 20 seconds per scene) driven by the **real live simulation engine** (showing 3D Patient, 3D Pod, Live Waveforms, Trends, and Roadmap).
- **Buttons & Operations:**
  - **`⏮ Prev` / `Next ⏭` / Scene Pills `1–9`:** Jump to any scene immediately.
  - **`⏸ Pause` / `▶ Play`:** Pauses/resumes both the scene timer and Web Speech voiceover (`speechSynthesis.pause()` / `resume()`).
  - **`↺ Restart`:** Resets to Scene 1 and starts playing.
  - **`CC On` / `CC Off`:** Shows/hides the bottom caption bar.
  - **`🔇 Voice Off` / `🔊 Voice On`:** Toggles built-in browser text-to-speech narration (starts immediately on the current scene when turned on).
  - **`🔊 Hear Filtered Audio`:** Plays the live 8000 Hz filtered acoustic signal for the current scene.
  - **`⛶ Fullscreen`:** Enters/exits fullscreen presentation mode.
  - **`Open Full Simulator`:** Returns to `index.html`.
- **Why Used in Simulation:** Gives students a polished presentation mode for live pitches or screen recordings.

---

## Page 3: 14 Automated Self-Tests (`tests.html`)

![Self-Tests](screenshots/15-self-tests.png)

- **What You See:** Summary counters (`Total: 14`, `Passed: 14`, `Failed: 0`) and a full diagnostics table covering PRNG determinism, 12-bit ADC bounds, Butterworth attenuation, 120s burst recall, low-frequency rejection, 6-windows/hr clock accounting, Activity Index sensitivity, 15% BLE packet loss, offline chronological sync, contact-loss precedence, 3-window alert trigger, 2-window anti-chatter hysteresis, battery classification, and full reset.
- **Buttons & Operations:**
  - **`Run All Tests`:** Re-executes all 14 tests live and updates the PASS/FAIL badges and diagnostic strings.
  - **`← Back to Simulator`:** Returns to `index.html`.

---

## Recommended Screen-Recording Order for Students

1. **Intro (`Ward View`):** Show all 4 ward cards and click `Open Patient Monitor →` on `DEMO-004`.
2. **3D Anatomy (`3D Patient`):** Switch from `External` → `Transparent` → `Abdomen Close-Up`, show `Place on RLQ (Valid)` vs. `Place on Dressing (Fault)`, then restore `RLQ`.
3. **Hardware (`Pod 3D`):** Click `Exploded`, `Cross-Section`, and inspect `PCB` and `Piezo Sensor`; drag the 2D pod onto the dressing and back to RLQ.
4. **Core DSP (`Live Monitor`):** Show RAW heartbeat spikes vs. clean Filtered bursts, click `▶ Play Filtered`, then click `+ Inject Noise` and `Simulate Contact Loss` → `Restore Contact`.
5. **Trends & Alerting (`Simulator & Signal` → `Alerts` → `Trends`):** Click `3. Low Activity (<25)` + `Step 3`, show the active alert in `Alerts` and click `Acknowledge`, then show the discrete dots in `Trends`.
6. **Engineering Proof (`Validation Lab` → `Self-Tests` → `Report`):** Click `▶ Run Live Verification`, show `tests.html` (`14/14 PASS`), and finish on `Report`.
