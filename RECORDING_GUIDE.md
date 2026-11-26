# Peristal — Video Recording & Export Guide

## 1. Preparing for Recording
1. Open `/studio/video` (`studio/video.html`) in Chrome or Edge at 1920×1080 display resolution.
2. Customize any `[STUDENT SPEAKER PLACEHOLDER]` lines in the Scene Editor so they reflect your real student team members.
3. Click **Enter 16:9 Recording Mode** (hides all editing controls and enters clean fullscreen presentation).

## 2. Capturing Video
- **Option A (Built-in Browser Capture — WebM):** Click **Record Screen (WebM)** in the studio toolbar, select the current browser tab, and play through the 10-scene timeline. When finished, click **Stop & Save WebM** to download `peristal-innovation-video.webm`.
- **Option B (OBS Studio / OS Screen Recorder):** Record the clean 1920×1080 fullscreen playback directly into MP4/MKV while recording student webcam/microphone audio in parallel.

## 3. Converting WebM to MP4 (if needed for Conrad Challenge upload)
Browsers natively export WebM via `MediaRecorder` rather than MP4. Convert cleanly to H.264 MP4 using FFmpeg:
```bash
ffmpeg -i peristal-innovation-video.webm -c:v libx264 -preset slow -crf 18 -c:a aac -b:a 192k peristal-final-1080p.mp4
```
