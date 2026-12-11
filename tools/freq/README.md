# FREQ local content proof of concept

Analyzes owned audio, recommends a beat-aligned promotional excerpt, and renders three distinct 1080 × 1920 H.264/AAC MP4s locally. Nothing uploads to the website or a third party. The web mockup remains independent of this pipeline.

Requires Python 3.13, FFmpeg/FFprobe on PATH, and macOS Arial/Impact fonts in `/System/Library/Fonts/Supplemental`. The font directory can be adapted in `render.py` for other operating systems.

```sh
python3 -m venv .venv
.venv/bin/pip install -r tools/freq/requirements.txt
.venv/bin/python tools/freq/analyze.py '/path/to/track.wav' --output .freq-output/release/analysis.json
.venv/bin/python tools/freq/render.py --audio '/path/to/track.wav' --artwork '/path/to/artwork.jpg' --analysis .freq-output/release/analysis.json --output .freq-output/release --artist KTRLFREQ --title Peaking
```

Use `--start SECONDS --duration SECONDS` on the renderer to override the recommended excerpt. Outputs overwrite matching filenames in the selected output folder, so choose a fresh output folder for each version.

Analysis ranks windows using RMS energy, energy lift and onset activity. Starts align to detected beats; clips use 32 estimated beats. Tempo is an estimate, with possible half/double-time ambiguity. Downbeats, phrase boundaries, genre, vocals, and lyrical hooks are not recognized. This initial heuristic is intended for creative review rather than guaranteed best-hook selection.

The renderer preserves the master’s level, adding only a 12 ms entrance and 120 ms ending fade to the excerpt. All three variations share an identical excerpt for comparison. The supplied artwork appears in every design. Frequency bars use short-time FFT magnitudes; motion follows detected beat times. No release date or availability is assumed.

Each export is probed for dimensions and audio/video duration agreement and fully decoded to detect encoding errors. `render-report.json` records timing, file sizes, selected excerpt and checks. Logs are retained per template. Intermediate media and virtual environments are gitignored to keep source audio and unpublished exports out of deployment.

This is a command-line proof of concept. Connecting uploads, job processing, previews, and downloads to the FREQ interface is the next implementation step. GitHub Pages cannot execute Python or FFmpeg; that processing must run locally or on an authenticated backend.
