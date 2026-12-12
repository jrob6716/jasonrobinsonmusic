# Organic content engine — Phase 2

## Working workflow

1. Open Content studio and choose your track. Artwork is required only for the original artwork templates.
2. Use **Automatic procedural visuals** to create neon tunnels, VHS-style waves, geometric studio graphics or a stylized night-drive scene without any stock media or API key.
3. Alternatively, search/import stock photos and videos through Pexels, or add your own images and clips to the visual library. Imports are capped at 12 assets, 150 MB per asset and 500 MB total. Videos must be browser-decodable and under 15 minutes. No source audio or artwork is sent to a stock provider.
4. Analyze the track for an energetic section, or set the section yourself. Review the excerpt and edit the tempo. Choose a treatment and one to three variations; a batch is capped at six exports. Original artwork templates have one variation per style.
5. Generate, review and download the videos. Rendering is real-time and requires a visible tab. Cancel stops the current render and preserves completed exports. Refreshing discards source assets and undownloaded exports.
6. Review/edit the generated caption, then copy it or add the video to Content calendar. Calendar items store metadata and captions locally, not the video files. Edit dates, times, target platforms and readiness for manual publishing. Export an ICS file to import into a calendar app.

## Automated visual sourcing

Pexels is the first implemented stock provider. A user supplies their own API key in the studio; the key stays in page memory, is never stored in localStorage or Git, and is sent only in the Pexels API Authorization header. Keyword searches are initiated explicitly and import up to three unique assets per search. Search results are cached in memory. Stock media is downloaded into local blobs for editing, avoiding tainted canvases and permanent remote dependencies in generated exports.

The app links to Pexels, retains contributor credits/source-page URLs/license links/retrieval times, and includes those records in each exported edit-plan JSON. Asset suitability and rights remain subject to the provider terms; the app does not infer endorsement or certify releases of identifiable people/brands. Pexels API access must be tested with a real user key. Automated tests mock the provider responses and media download, including attribution and nonpersistence of the key.

Provider docs: https://www.pexels.com/api/documentation/ and https://www.pexels.com/license/.

Pixabay, AI image/video models, and automatic background stock searches are not connected. No paid AI service is called. Procedural visuals are code-generated motion graphics rather than generative AI. Keys do not persist across page reloads or navigation away from the studio.

## Editing behavior

New styles work with automatic visuals or the visual library. Uploaded/stock videos are cut on an estimated tempo grid (2 beats for rave, 4 for VHS, 8 for studio/night drive), with a small first/last partial shot when the selected section crosses the grid. Very dense timelines are bounded to at most roughly 24 shots. Clips are sequenced deterministically with different starting order/offsets per variation, and short clips loop. Images receive a moving center crop. Playback/canvas recording runs on the browser's real-time clock, so precise professional timeline/frame guarantees are outside this prototype.

Portrait output uses a center crop; review landscape source assets for framing. The default source audio is the user's master, with short entrance/ending fades. Source clip audio is muted. Animation uses the selected tempo and actual audio spectrum. The system does not identify lyrics, verified downbeats, drops, narrative meaning or genre. It does not generate sung-lyric captions. Availability wording defaults to neutral and is only changed when the user explicitly chooses Coming soon or Out now.

Caption/hook/hashtag drafts use local templates and artist/style metadata, not an external language model. A published release's smart link is included when the release is selected in the signed-in workspace. Edit-plan downloads include the original generated caption; edits made in the result card are copied to the calendar but do not rewrite the original generation report.

## Calendar and persistence

Plans live under `freq-content-calendar-v1` in localStorage and remain after a refresh. No cloud calendar synchronization or social-media publishing is performed. ICS timestamps are floating local times, without a timezone ID; calendar apps interpret them in the importing user's local timezone. Each item is marked Draft until manually approved. File names link a plan to its separately downloaded video; the app does not claim it has scheduled a social post.

## Checks

```sh
node --test tests/freq-creative.test.js
node tests/freq-studio-browser.cjs
node tests/freq-phase2-browser.cjs
node tests/freq-links-browser.cjs
```

The new checks cover gapless tempo-grid plans, bounded source seeks/short-clip loops, distinct seeds, neutral copy defaults, valid escaped/folded ICS, all three automatic exports and full decode, real local-footage motion, mocked Pexels imports and source records, absence of API keys in persisted data/reports, editable captions, persistent calendar state and mobile overflow. The existing artwork export and release-page tests remain part of regression coverage.

## Waveform section editor

The content studio now uses a local canvas waveform built from the decoded audio. The overview pans the detailed waveform; zoom controls and Fit selection help inspect a section. Scrub moves the playhead without changing the region. Select region lets users drag out a new 5–30 second selection. Orange edge handles trim it, and the top bar moves the complete region. Pointer capture supports mouse/touch dragging. Focused handles accept arrow keys in 0.1-second steps, or 1-second steps with Shift; Home/End move to valid bounds.

Dragging either edge previews short slices of audio in the direction of travel, with pitch responding to drag speed. Double-click the detailed waveform to play from the pointer in either mode. The transport button switches to Pause during playback. Play selection auditions the chosen section and can loop it. The displayed selection controls the renderer and edit-plan report. Fine timing exposes the existing exact start/length overrides, and invalid manual values still prevent generation. Audio analysis updates the visual region automatically. The decoded waveform and chosen section remain during workspace navigation but are not stored after a page reload. No waveform library or remote audio upload is required.

Run `node tests/freq-waveform-browser.cjs` against the local static server to check scrubbing, selection creation/movement/trim, keyboard adjustments, zoom, preview/loop behavior, navigation retention, mobile overflow, and the selected start/length in an actual generated export.
