# Peristal Virtual Prototype v1
**Interactive Post-Operative Acoustic Bowel Sound Surveillance Simulation**  
*Built for student innovation competition (Conrad Challenge) by Team Shreenidhi.*  
*Code written with AI assistance (Google Antigravity / Gemini).*

---

### Mandatory Disclaimer
> **SIMULATION MODE:** All waveforms, audio sounds, scores, alerts, and patient motility states in this application are 100% synthetically generated for concept demonstration. They are **not** real patient measurements, diagnostic outputs, or clinically validated thresholds. The 200–1000 Hz acoustic band is a proposed simulation band and not a proven clinical standard.

---

## 1. Overview & How It Works

**Peristal** is a concept for an autonomous, non-invasive wearable acoustic pod placed on the lower abdomen after gastrointestinal or pelvic surgery. It listens intermittently for acoustic peristaltic motility sounds ("bowel sounds") to detect quiescence early, providing surgical teams with objective surveillance before clinical symptoms manifest.

In this Virtual Prototype v1, the complete end-to-end telemetry and analytical pipeline is simulated directly in the client browser using vanilla JavaScript, HTML5 Canvas, Web Audio API, and Three.js:

1. **Synthetic Signal Generator (`js/rng.js`, `js/generator.js`):**
   - Seeded deterministic PRNG (`mulberry32`).
   - Generates 8000 Hz synthetic audio windows (20s demo or 120s clinical).
   - Simulates acoustic bowel sound bursts: multi-sine frequency mix (200–1000 Hz), exponential attack/decay envelope, and onset broadband transient.
   - Generates controllable environmental interferences: body vibration (60–90 Hz heart thump at 1.2 Hz, 0.25 Hz breathing envelope), ward speech (100–3000 Hz formant noise with 4 Hz syllables), clinical pump/alarm hum (120 Hz + harmonics), and patient motion artifacts (large low-frequency swings + friction click).
   - Generates hidden ground-truth timestamps and features for internal detection verification.

2. **Virtual Front End, ADC & DSP (`js/dsp.js`):**
   - Analog front-end model: +20 dB sensor gain (adjustable ±12 dB), 1st-order 80 Hz high-pass filter, 1st-order 1.8 kHz low-pass filter, hard clipping at ±1.0, and 12-bit quantization (`round(x * 2047) / 2047`).
   - 4th-order Butterworth-style 200–1000 Hz bandpass filter (cascaded RBJ cookbook biquad stages) providing >40 dB attenuation at 50 Hz and >30 dB at 2000 Hz while preserving 500 Hz (<0.2 dB loss).
   - Non-machine-learning rule-based burst detector: rectifies signal, computes 25 ms RMS frames with 5 ms hop, smooths over 50 ms, computes dynamic rolling noise floor via 4-second median + 4×MAD, merges gaps <80 ms, rejects outliers <20 ms or >2000 ms.
   - Goertzel spectral estimation scanning 200–1000 Hz in 50 Hz increments.
   - Ground truth matching (50 ms tolerance window) yielding True Positives, False Negatives, False Positives, Precision, and Recall.

3. **Activity Index & Scenarios (`js/scoring.js`):**
   - Formula:
     $$\text{burstsPerMin} = \frac{\text{eventCount}}{\text{windowSec} / 60}$$
     $$\text{burstComponent} = \text{clamp}\left(\frac{\text{burstsPerMin}}{8}, 0, 1\right)$$
     $$\text{energyComponent} = \text{clamp}\left(\frac{\text{meanBurstEnergy}}{0.28}, 0, 1\right)$$
     $$\text{rhythmComponent} = 1 - \text{clamp}\left(\text{CV}(\text{IBI}), 0, 1\right) \quad (\text{0 if } <3 \text{ bursts})$$
     $$\text{ActivityIndex} = \text{round}\left(100 \times [0.50 \cdot \text{burst} + 0.30 \cdot \text{energy} + 0.20 \cdot \text{rhythm}]\right)$$
   - Four scenarios: Normal/Active (~6 bpm, index 55–80), Post-op Recovery (1 to 7 bpm over 72h), Low Activity (~0.5 bpm, index <25), and Noisy Ward (70% noise with speech, pump, and motion).

4. **Device Hardware & Virtual BLE (`js/device.js`):**
   - 20% clinical duty cycle: 2 minutes listening every 10 minutes (6 windows per hour).
   - Speed modes: Demo (20s listen / 20s sleep) and Fast (3s listen / 3s sleep). Step 1 / Step 3 immediate processing.
   - Operational states: `LISTENING`, `SLEEPING`, `CONTACT_LOSS`, `OFFLINE_BUFFERING`, `RECONNECTING`, `SYNCING`.
   - Virtual BLE telemetry packets with sequence tracking, timestamp, and simulated packet loss (0%, 2%, 5%, 15%).
   - Offline buffering (up to 24 hours / 144 windows) with chronological sync upon reconnection.
   - 225 mAh coin cell battery discharge model based on clinical mAh drain (0.05 mA sleep, 2.8 mA listen+DSP, 5.3 mA BLE TX).

5. **Alert Engine (`js/alerts.js`):**
   - Window validity check: Contact ≥60% AND Signal Quality ≥50%.
   - Trigger rule: Activity Index <25 for 3 consecutive valid windows.
   - Clearing hysteresis: Activity Index >35 for 2 consecutive valid windows (prevents chattering).
   - Contact loss precedence: Contact <40% halts low-activity alerts and displays: *"Pod not in contact. This is NOT absence of bowel activity."*
   - Strictly enforces mandatory terminology: `"Pattern demonstrated: sustained low simulated acoustic activity"`.

6. **Web Audio & Charts (`js/audio.js`, `js/charts.js`):**
   - Web Audio API (AudioContext) initialized exclusively after user click. Fully functional when muted.
   - Dual high-performance 2D Canvas monitors with synchronized horizontal time axis, burst highlight overlays, playhead cursor, and zoom/pan.
   - Discrete acquisition trend scatter graph (draws dots per window, never an interpolated line through sleep periods).

7. **3D Pod & 2D Placement Tool (`js/pod3d.js`):**
   - 40 mm × 9 mm physical pod model in Three.js with OrbitControls, [Device], [Exploded], and [On Patient] views. Clickable layer inspector. Automatic SVG fallback if WebGL/Three.js is unavailable.
   - 2D SVG abdominal placement tool with touch/mouse dragging, sterile dressing collision warning, and green check in right lower quadrant (RLQ).

8. **Printable Clinical Summary Report (`index.html`):**
   - Formatted for clean printing (`window.print()`) with synthetic patient metadata, trend summary, and disclaimers.

---

## 2. REAL vs. SIMULATED vs. FUTURE

| Domain | Fidelity Classification | Description in Prototype |
|---|---|---|
| **DSP Filters & Mathematics** | **REAL** | 4th-order Butterworth biquad filters, Goertzel spectral analysis, RMS moving window, rolling median MAD thresholding, 12-bit quantization, and alert hysteresis run in real-time in JavaScript. |
| **Telemetry & Protocols** | **REAL / SIMULATED** | State machine, packet sequence tracking, offline FIFO buffering, and drop rates run real code; actual 2.4 GHz radio transmission is simulated in-memory. |
| **Acoustic Signals & Noise** | **SIMULATED** | Peritoneal acoustic bowel sounds, cardiac vibrations, respiratory chest rumble, speech interference, and pump hum are synthetically generated from mathematical models. |
| **Patient & Physiology** | **SIMULATED** | Surgical recovery timeline, peristaltic rate changes, and clinical states are synthetic demo profiles. |
| **Hardware & Clinical Integration** | **FUTURE** | Physical piezo contact microphone, Bluetooth Low Energy 5.3 SoC hardware, ISO 13485 manufacturing, IRB-approved clinical validation trials, FDA 510(k) de novo clearance, and hospital HL7/FHIR EHR interfaces. |

---

## 3. Libraries Used

- **Tailwind CSS (via CDN):** `https://cdn.tailwindcss.com` — Utility-first styling for clinical monitor dark UI.
- **Three.js (r128):** `https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js` — 3D cylinder rendering of the pod layers.
- **OrbitControls:** `https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js` — Camera pan, rotate, and zoom.
- **Web Audio API (Native browser standard):** Synthesizes 8000 Hz raw and filtered audio buffers on demand.
- **No external frameworks, no build tools, no Node.js runtime required for user execution.**

---

## 4. How to Run

1. **Option A: Direct Double-Click**
   - Open `index.html` in any modern web browser (Chrome, Edge, Firefox, Safari).
   - Because classic `<script src>` tags are used without ES module imports, it opens directly from the local file system (`file://`).

2. **Option B: Local Web Server**
   - Open a terminal in this directory and start any static server, e.g.:
     ```bash
     npx serve .
     # OR
     python -m http.server 8000
     ```
   - Navigate to `http://localhost:8000/index.html`.

3. **Running Self-Tests:**
   - Open `tests.html` in the browser or click the **"🧪 Self-Tests"** button in the app navigation bar.
   - All 14 automated tests run instantly and display pass/fail status and diagnostics.

---

## 5. Script Loading Order

All scripts share state through the global namespace `window.Peristal` and load in the following fixed classic order:
1. `js/rng.js` (Mulberry32 PRNG)
2. `js/generator.js` (Synthetic bowel sound & interference generator)
3. `js/dsp.js` (ADC quantization, Butterworth bandpass filter, Goertzel, burst detector)
4. `js/scoring.js` (Activity Index calculation and scenarios)
5. `js/device.js` (Duty cycle, battery model, virtual BLE, and offline buffer)
6. `js/alerts.js` (Window validation, low-activity detection, and hysteresis)
7. `js/charts.js` (Canvas waveform and trend renderers)
8. `js/audio.js` (Web Audio API sound playback)
9. `js/pod3d.js` (Three.js 3D pod and 2D abdominal placement tool)
10. `js/ui.js` (DOM controller, status strip, and tab switcher)
11. `js/app.js` (Main coordinator loop)
