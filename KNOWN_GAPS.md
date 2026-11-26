# Known Gaps & Simplifications (Peristal Virtual Prototype v1)
*Prepared for Conrad Challenge Student Innovation Review. Items listed in priority order for v2+ development.*

---

### Priority 1: Acoustic Physics & Biological Complexity
1. **Simplified Peritoneal Sound Generation (v1 Implementation):**
   - *v1 Approach:* Bowel sound bursts are generated as an exponential attack/decay envelope applied to a sum of 3 random sinusoids (200–1000 Hz) plus a brief onset broadband noise transient.
   - *Limitation:* Real peristaltic sounds exhibit complex non-stationary acoustic phenomena, including turbulent gas-liquid mixing rumblings, acoustic dispersion across visceral mesentery, and viscoelastic acoustic damping from subcutaneous adipose tissue.
   - *v2+ Plan:* Integrate non-linear fluid dynamics simulations or empirical acoustic recordings collected under IRB approval to synthesize higher-order hydrodynamic acoustic phenomena.

2. **Single-Point Acoustic Reception:**
   - *v1 Approach:* Evaluates acoustics as a single scalar channel representing one contact microphone on the abdominal wall.
   - *Limitation:* The gastrointestinal tract spans multiple anatomical regions (stomach, duodenum, jejunum, ileum, ascending/transverse/descending colon). A single sensor cannot localize sound origin or trace transit.
   - *v2+ Plan:* Multi-pod acoustic array (4-quadrant RLQ, RUQ, LUQ, LLQ) with cross-correlation time-difference-of-arrival (TDOA) spatial sound localization.

---

### Priority 2: Environmental & Hospital Interference Models
3. **Synthetic Ambient Ward Noise:**
   - *v1 Approach:* Speech is modeled via 4 Hz modulated formant sine mixtures; infusion pumps are modeled as 120 Hz harmonics; motion is modeled as low-frequency swings + friction noise.
   - *Limitation:* Does not capture hospital acoustic reflections, bedrail impacts, surgical electrocautery RF noise, or respiratory ventilator rhythmic hiss.
   - *v2+ Plan:* Ingest binaural ward noise recordings and add adaptive acoustic noise cancellation (ANC) using a secondary outward-facing reference microphone.

4. **Abdominal Wall Contact Impedance:**
   - *v1 Approach:* Contact quality is modeled as a 0–100% scalar that attenuates signal and adds baseline noise.
   - *Limitation:* Physical hydrogel sensors experience frequency-dependent acoustic impedance mismatches when contact dries or wrinkles.
   - *v2+ Plan:* Add dual-frequency bio-impedance spectroscopy (measuring contact resistance and reactance) to directly monitor skin contact state.

---

### Priority 3: Hardware & Telemetry Simulation
5. **Virtual BLE In-Memory Bridge:**
   - *v1 Approach:* Simulated Bluetooth Low Energy packets are created and dropped via an in-memory state machine.
   - *Limitation:* No real over-the-air radio transmission, GATT characteristics, or hardware framing occurs.
   - *v2+ Plan:* Support Web Bluetooth API (`navigator.bluetooth`) in v2 so the prototype website can connect directly to an actual physical ESP32 or Nordic nRF52840 prototype pod.

6. **Battery Discharge Profile:**
   - *v1 Approach:* Consumes mAh from a 225 mAh pool based on static clinical operating current estimates (0.05 mA sleep, 2.8 mA active, 5.3 mA TX).
   - *Limitation:* Does not model temperature-dependent capacity loss, internal battery ESR voltage sag under RF transmission bursts, or non-linear lithium coin-cell discharge curves.
   - *v2+ Plan:* Integrate empirical CR2032 discharge look-up tables with temperature compensation.

---

### Priority 4: Detection & Scoring Heuristics
7. **Rule-Based Detector vs. Machine Learning:**
   - *v1 Approach:* Burst detection relies entirely on RMS energy frames, rolling median MAD thresholding, and Goertzel spectral scans.
   - *Limitation:* While transparent and lightweight, purely amplitude-based thresholding can misclassify loud coughs or bed movements as bowel bursts if they slip past the 200–1000 Hz filter.
   - *v2+ Plan:* Deploy a tiny edge 1D Convolutional Neural Network (TinyML / TensorFlow Lite Micro, <15 KB) to distinguish peristaltic acoustic morphology from mechanical impacts.

8. **Activity Index Normalization Constant (REF_ENERGY):**
   - *v1 Approach:* `REF_ENERGY` is fixed at 0.28 based on synthetic signal calibration.
   - *Limitation:* In real patients, baseline bowel sound acoustic power varies widely based on abdominal wall thickness (BMI), surgical incision proximity, and hydration.
   - *v2+ Plan:* Add patient-specific baseline calibration during post-op hour 0–2.
