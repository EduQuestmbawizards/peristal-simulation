# Peristal — Master Implementation Plan (Conrad Challenge 2026–27)

## Phase 0: Existing Project Audit (Completed)
- **Existing Core Modules (`js/`):**
  - `rng.js` (Mulberry32 PRNG), `generator.js` (8000 Hz synthetic bowel bursts + 4 interference models), `dsp.js` (12-bit ADC, 4th-order Butterworth 200–1000 Hz BPF, RMS+MAD burst detector, Goertzel scan), `scoring.js` (Activity Index + 4 scenarios), `device.js` (20% duty cycle, virtual BLE, packet loss, 24h offline buffer, 225 mAh battery model), `alerts.js` (validity + 3-window trigger + 2-window hysteresis), `charts.js` (Canvas waveforms & discrete trends), `audio.js` (Web Audio 8 kHz), `pod3d.js` (Three.js 40×9 mm pod + 2D SVG placement), `ui.js`, `app.js`.
  - `tests.html`: 14 automated unit tests passing at baseline.
  - Git baseline checkpoint created (`b352dc2`).

## Phase 1: Complete Interactive Digital Prototype (`simulator.html` + `demo.html` + `js/`)
- **1.1 Virtual Human Patient (`js/patient3d.js`):** Interactive Three.js human torso on hospital bed, stylized small/large intestines, transparent anatomy mode, surgical dressing, attached Peristal pod, peristaltic contraction animations, animated acoustic propagation waves, sensor activation pulse, skin-to-sensor contact visualization, synchronized with `window.Peristal.App`. Labeled *illustrative*.
- **1.2 Complete Signal Journey (`simulator.html` + `js/pipeline-inspector.js`):** Interactive 12-stage signal chain (Intestinal acoustic event → abdominal tissue → skin vibration → piezo sensor → analog front end → ADC → digital filter → burst detector → Activity Index → BLE → tablet → clinician review) with live inputs/outputs, engineering rationale, and limitations.
- **1.3 Enhanced 3D Device Explorer (`js/pod3d.js` upgrade):** Add transparent shell mode, sensor cross-section, acoustic membrane, LED indicator, BLE antenna/SoC, smooth camera transitions, engineering hotspots, and dual architecture documentation (disposable vs. rechargeable — unconfirmed).
- **1.4–1.5 Hospital Workflow & All 10 Scenarios:** 15-step interactive clinical workflow wizard synchronized with application state; all 10 scenarios (Normal, Post-op recovery, Sustained low activity, Noisy ward, Patient movement, Poor contact, Low battery, BLE disconnect, Offline buffering, Reconnect & sync) + Pause/Resume, Speed, Seed.
- **1.6 Engineering Validation Lab (`simulator.html` Validation tab + `js/validation-lab.js`):** Embedded real-time test runner, DSP frequency response sweep plot (50–2500 Hz), FFT/Goertzel frequency spectrum chart, TP/FP/FN/Precision/Recall on labeled synthetic data, CSV & JSON export.
- **1.7 Guided Judges Demo (`demo.html`):** 3-minute automated 9-scene presentation with fullscreen mode, play/pause, prev/next, restart, progress bar, captions, narration audio/controls, and live simulation engine integration.

## Phase 2: Official Public Product Website
- Clean, light-mode + deep navy/medical teal healthcare branding distinct from the dark engineering simulator.
- Pages:
  - `index.html` (`/`) — Hero ("Listening to Recovery"), Problem, Solution, How It Works, Features, Interactive 3D Showcase, Hospital Experience, Impact, Validation Roadmap, Editable Team Profiles, Final CTA.
  - `technology.html` (`/technology`, `/how-it-works`) — Deep dive into acoustic sensing, 200–1000 Hz proposed band, Activity Index math, BLE & limitations.
  - `product.html` (`/product`) — 3D renders, dimensions (40×9 mm proposed), materials, adhesive, placement, tablet UI, packaging, hardware architecture alternatives (disposable vs. rechargeable).
  - `validation.html` (`/validation`, `/impact`, `/team`) — Live software verification results vs. future bench/clinical validation, impact & team section.

## Phase 3: Product Design & Asset Studio (`studio/assets.html`)
- Unified Three.js Render Gallery (14 preset compositions: Front, Rear, Top, Side, Isometric, Hero, Exploded, Transparent, Cross-section, On Patient, Beside Dressing, Beside Tablet, Adhesive Packaging, Charging Tray).
- Render Controls (camera angle, zoom, lighting, background/transparent, rotation, component visibility, explode distance, shadow) + 16:9 / 1:1 high-res PNG export.
- Exportable SVG/PNG Engineering Diagrams (8 diagrams).
- Branding Kit + `BRAND_GUIDELINES.md` + `assets/` folder.

## Phase 4: Innovation Video Production Studio (`studio/video.html`)
- 4m 30s (10-scene) Conrad Challenge storyboard & scene builder with live 3D/waveform/dashboard integration, editable narration & duration, 1920×1080 clean recording mode, MediaRecorder WebM capture where supported + clear screen-recording/MP4 conversion guide.
- Generated files: `INNOVATION_VIDEO_SCRIPT.md`, `VIDEO_STORYBOARD.md`, `RECORDING_GUIDE.md`, `SUBTITLE_SCRIPT.srt`, `VIDEO_ASSET_LIST.md`.

## Phase 5: Innovation Brief Workspace (`studio/brief.html`)
- 10 editable sections matching 3,000-word Conrad Challenge target with live per-section & total word counters, configurable limits, Markdown/HTML/Print export, localStorage auto-save.
- Editable Business Model / BOM Financial Calculator, Competitor Comparison Table, and Scientific Reference Manager (strictly distinguishing verified vs. requiring-verification).

## Phase 6: Submission Readiness Center & Final Package (`studio/submission.html`)
- Completion tracking, automated quality checks (links, word limits, disclaimers, placeholders, test status), `DEPLOYMENT_GUIDE.md`, `deliverables/` directory structure, and `FINAL_DELIVERY_REPORT.md`.
