# FREQ studio

The `/freq/` route remains unlinked from the main landing page and includes a noindex directive. It is publicly accessible to anyone with the URL.

The content studio uses Web Audio, Canvas and MediaRecorder to analyze and render user-selected audio and artwork on their device. No source files, artwork or video exports are uploaded. The browser chooses MP4/H.264/AAC when supported, or WebM. Real-time recording requires a visible tab; hiding the tab interrupts the job rather than silently completing a frozen video. Generated files exist in browser memory until refresh; download them to keep them.

Audio files are capped at 150 MB and 15 minutes; artwork at 20 MB. Clips can be 5–30 seconds. Analysis uses RMS energy and onset autocorrelation to estimate tempo and recommend an energetic excerpt. Results are heuristic, not musicological or hook recognition, and can be overridden. Browser results may differ from the Python/Librosa prototype. Encoding duration can include a small amount of browser scheduling overhead.

Smart links, release pages and shared analytics are implemented separately; see `backend/freq-smart-links.md`. Phase 2 adds automatic visuals, local/stock media editing, caption drafts and a local posting calendar; see `freq/PHASE2.md`. Social publishing remains manual.

Local validation with Chrome and FFmpeg installed:

```sh
python3 -m http.server 4173
node tests/freq-studio-browser.cjs
```

The test creates temporary synthetic audio, checks validation errors and analysis, generates all three videos, verifies 1080×1920 video and audio streams, fully decodes each file, and checks result retention, mobile overflow and absence of uploads.
