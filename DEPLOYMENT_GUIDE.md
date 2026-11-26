# Peristal — Deployment & Hosting Guide

## 1. Architecture Summary
Peristal is a zero-build static web ecosystem using plain HTML, CSS (Tailwind CDN), and vanilla JavaScript (`window.Peristal`). There are no backend servers, databases, or secret environment variables required.

## 2. Public vs. Internal Routes
- **Public Routes:**
  - `/` (`index.html`) — Official Product Website
  - `/technology` (`technology.html`)
  - `/product` (`product.html`)
  - `/validation` (`validation.html`)
  - `/demo` (`demo.html`) — 3-Minute Guided Judges Demo
  - `/simulator` (`simulator.html`) — Interactive Engineering Simulator
  - `/tests.html` — 14-Test Verification Suite
- **Internal Studio Routes (Local-Only Drafts):**
  - `/studio/assets` (`studio/assets.html`)
  - `/studio/video` (`studio/video.html`)
  - `/studio/brief` (`studio/brief.html`)
  - `/studio/submission` (`studio/submission.html`)
  - *Security Note:* Internal studios store drafts exclusively in the user's browser `localStorage` and are intentionally omitted from public navigation. For public production hosting, either exclude the `studio/` directory from the public deployment artifact or protect `/studio/*` behind hosting-provider authentication (e.g., Cloudflare Access or Basic Auth). Never rely on hidden links or `robots.txt` for access control.

## 3. Deploying to Static Hosting (Vercel / Netlify / GitHub Pages)
- **Vercel:** Deploy directly from the repository root. `vercel.json` automatically maps clean extensionless routes (`/technology`, `/simulator`, etc.) to their `.html` files.
- **Local Preview:** Run `python -m http.server 8000` in the project root and open `http://localhost:8000/index.html`.
