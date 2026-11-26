# Peristal — Innovation Video Script (Target: 04:30)
*Note: Student speaker segments are marked with `[STUDENT SPEAKER PLACEHOLDER]` and must be recorded by the actual student team members.*

### Scene 1 (00:00–00:25) — Postoperative Monitoring Problem
**[STUDENT SPEAKER 1 — ON CAMERA / VOICEOVER]:**
"After major abdominal surgery, clinicians need to know when a patient's bowel motility is returning. Today, that relies on brief 30-second stethoscope checks during nursing rounds—leaving over 99% of the recovery timeline unmonitored."

### Scene 2 (00:25–00:45) — Student Team & Peristal Concept
**[STUDENT SPEAKER 2 — ON CAMERA]:**
"We are [Team Shreenidhi — insert verified student names and school]. To help bridge this monitoring gap, we designed **Peristal**: a non-invasive wearable abdominal acoustic pod concept."

### Scene 3 (00:45–01:15) — Product Reveal & Wearable Design
**[VOICEOVER — 3D HERO POD]:**
"Peristal is proposed as a compact, 40-millimeter diameter, 9-millimeter thick circular pod that rests gently on intact skin beside the surgical dressing."

### Scene 4 (01:15–01:45) — Internal Device Components
**[VOICEOVER — 3D EXPLODED VIEW]:**
"Inside the sealing skirt and hydrogel adhesive ring sit a passive piezoelectric contact sensor, an acoustic coupling membrane, a 12-bit ADC microcontroller, a Bluetooth Low Energy radio, and a 225 milliamp-hour power cell."

### Scene 5 (01:45–02:15) — Virtual Patient & Acoustic Signal Capture
**[VOICEOVER — 3D PATIENT]:**
"In our interactive digital prototype, illustrative peristaltic waves propagate from the abdomen to the pod during a 20% duty cycle—listening for 2 minutes every 10 minutes to conserve battery."

### Scene 6 (02:15–02:45) — Signal Processing & Hospital Dashboard
**[VOICEOVER — LIVE WAVEFORMS]:**
"Hospital wards are noisy. Our real-time JavaScript DSP pipeline applies a 4th-order Butterworth filter across the proposed 200 to 1000 Hertz simulation band, rejecting cardiac rumble, breathing, and ward noise to compute an objective Activity Index."

### Scene 7 (02:45–03:10) — Surveillance Alert Workflow
**[VOICEOVER — TRENDS & ALERTS]:**
"Rather than fabricating continuous lines across sleep, Peristal plots discrete window dots. If skin contact is valid and Activity Index stays below 25 for three consecutive valid windows, it raises a non-diagnostic surveillance alert—with hysteresis to prevent chattering."

### Scene 8 (03:10–03:35) — Prototype Verification & Limitations
**[STUDENT SPEAKER 3 — VOICEOVER]:**
"We verified our digital DSP, BLE buffering, and alert logic with 14 automated software tests. Importantly, these are synthetic software verifications—not physical bench tests or clinical trials."

### Scene 9 (03:35–04:00) — Market Opportunity & Business Concept
**[STUDENT SPEAKER 4 — VOICEOVER]:**
"With millions of inpatient abdominal procedures performed globally each year, a low-burden postoperative acoustic surveillance pod has strong potential for surgical wards."

### Scene 10 (04:00–04:30) — Potential Impact, Future Validation & Closing
**[ALL TEAM MEMBERS — CLOSING]:**
"Our next steps are physical piezo benchtop testing, phantom characterization, and future IRB feasibility studies. Peristal—Listening to Recovery."
