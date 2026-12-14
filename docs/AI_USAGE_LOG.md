# AI usage log

Course requirement (10% of the grade in both courses). Add a row every time an AI tool helps.

| Date | Who | Tool | What it helped with | What we checked/changed ourselves |
|---|---|---|---|---|
| 2026-12-11 | Anandhio | Claude | Brainstormed case study, web flow, design principles | Chose lecturer case study; English only |
| 2026-12-12 | Anandhio | Claude + Figma MCP | Built design system, pages and states in Figma | Picked fonts (Besley + Onest) and palette (Emerald & Sunflower) |
| 2026-12-12 | Anandhio | Claude | Drafted web architecture and these docs | Reviewed API contract with team |
| 2026-12-12 | Anandhio | Claude Code + Figma MCP | Implemented the web app and API (phases 1–5) with a placeholder model | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Wrote the README and .gitignore | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Connected the vc_fix_run checkpoints as a temporary model: rebuilt the missing model code from the weights, added ready-made TTS and vocoder | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Moved model code and weights into one `models/` folder | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Compared our model with kNN-VC using a separate speaker model, and added ready-made kNN-VC as the temporary default | [fill] |
| 2026-12-12 | Anandhio | Claude Code + Figma MCP | Home v7, part 1: synced the docs and design tokens with Figma | [fill] |
| 2026-12-12 | Anandhio | Claude Code + Figma MCP | Home v7, parts 2–5: new components, one-page studio card, About updates, 30 s – 1 min limits, browser checks | [fill] |
| 2026-12-12 | Anandhio | Claude Code + Figma MCP | Home v7, final pass: compared the code with the Figma frames, unified text links and spacing, kept the rating when switching steps | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Hero: removed the eyebrow pill and added space above the intro; model picker is now a labelled pill; footer reads "echo 2026" | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Replaced the native model picker with a custom Select dropdown | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Step 1: small outlined buttons for upload/keep, one-line tips, even passage colour; connected stepper line; logo mark in footer | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Centred the triangle in the play button | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Vertically centred the text in small buttons | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Removed the step 1 tips and About eyebrow; studio card 1000px wide; "For the nerds" open by default; new dark footer | [fill] |
| 2026-12-12 | Anandhio | Claude Code | "echo" set in the logo typeface inside text; footer simplified to logo and links | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Motion tokens and animations across the app: presses, steps, result, recording, scroll reveal | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Boxes glide to their new size between steps and states (Morph); "Record again" returns to the mic; slim scrollbar | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Clearer spacing hierarchy on every screen; scrolling centers the open step | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Checked the project against the course brief; rebuilt the About page as "What is echo?" with values read from our saved training logs, and drafted the analysis text | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Shortened the "What is echo?" page: key points first, details behind click-to-open rows; removed rubric labels; centred chip text | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Centred the section labels at normal screen scales and matched the number size to the label | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Larger chip text (14px) so it centres without a workaround; "Learn more" link at the end of the hero text | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Final consistency check of every page: outlined buttons vs flat labels, same section headings, text width, card grids and tables on small screens | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Made ready-made Qwen3-TTS 0.6B Base the default model: compared it with kNN-VC on held-out clips, made it about 10 times faster, updated the docs and About page | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Vertically centred the labels in the Original / AI voice toggle | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Downloaded WAV files: consistent file names, and model, scores and date saved inside the file | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Cut the model list to two: Qwen3-TTS and our model | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Connected `final.pt` as our model: found its missing input settings by testing, replaced the similarity judge (ECAPA was used in training), compared all models again, updated the docs and About page | [fill] |
| 2026-12-12 | Anandhio | Claude Code | nginx reverse proxy: static build on :8080, `/api` to FastAPI, SPA fallback, upload size and timeout limits, start/stop script and runbook | Checked the proxy strips `/api`, the 10 MB upload limit still passes, and deep links fall back to `index.html` |
| 2026-12-12 | Anandhio | Claude Code | README start guide: full local vs nginx, step by step, so the site can be demoed from one URL | Followed both command sequences on Windows; confirmed :5173 and :8080 serve the app |
| 2026-12-12 | Anandhio | Claude Code | Public access with the laptop as host: Cloudflare quick tunnel script, README steps and caveats | Opened a tunnel, loaded the app and `/api/health` through the public HTTPS URL, then closed it |
| 2026-12-12 | Anandhio | Claude Code | nginx basic-auth login (apr1, password script) and a named-tunnel script for a stable Cloudflare URL | Confirmed 401 without credentials and 200 with them, locally and through a tunnel |
| 2026-12-12 | Anandhio | Claude Code | Documented the no-domain case: keep the quick tunnel running, or use Tailscale Funnel | [fill] |
| 2026-12-12 | Anandhio | Claude Code | Hardened nginx for laptop hosting: per-IP rate and connection limits, verb allow-list, cross-site POST block, security headers with a CSP that keeps fonts and the mic working, a `rate_limited` UI state and a security section in the runbook | Checked 401/405/403/429 with curl, that limits count before the login and stay per client IP behind the tunnel, and the header set on HTML, assets and API responses; [fill] one browser run of enroll → generate with the CSP on |
| 2026-12-13 | Anandhio | Claude Code | Added kNN-VC, echo 1 and echo 2 to the model list; checked that echo 2 works with echo 1's settings and scored it on the same 15 pairs; updated the docs and About page | [fill] |
| 2026-12-13 | Anandhio | Claude Code | Clearer names for generated audio in `api/tmp/`: model, noise, date, voice match; results can be downloaded as WAV or MP3 | [fill] |
| 2026-12-13 | Anandhio | Claude Code | Real MCD for every model in "For the nerds": the model re-speaks a held-out part of the sample and is compared with the real one; also in the API, WAV details and CSV | [fill] |
| 2026-12-13 | Anandhio | Claude Code | Drew three architecture diagrams from the code (system, echo pipeline, generator) in `docs/diagrams/` | [fill] |
| 2026-12-13 | Anandhio | Claude Code | Corrected an earlier AI mistake: the generator in `models/echo1/model.py` had been rebuilt by AI from `final.pt` with wrong activations, dilations and mel statistics. Replaced it with the design from our training code (https://github.com/reygish/voice-over-gan), compared old and new on the same clips, updated the docs, diagrams and About page | [fill] |
| 2026-12-13 | Anandhio | Claude Code | Read our training code and notebook, and used them to fill in the data split, training settings, training curves and scores of echo 2 in the docs and About page; drew the training diagram | [fill] |
| 2026-12-13 | Anandhio | Claude Code | Cleaned up `models/`: the app now offers Qwen3-TTS, kNN-VC and echo-v0 to echo-v3 (echo 1 is now echo-v2, echo 2 is echo-v3); connected echo-v0 and echo-v1 with the networks from our training code; moved everything else to `models/archive/`; updated the docs and About page | [fill] |
| 2026-12-13 | Anandhio | Claude Code | Drew diagrams comparing echo-v0 to echo-v3 and showing the voice pipeline and training of echo-v0 and echo-v1; updated the other diagrams; wrote the explanation of each model on the architecture page | [fill] |
| 2026-12-13 | Anandhio | Claude Code | Rewrote "What is echo?" as a short, plain explanation of the four models with diagrams; moved the experiment data for the report to `docs/experiments.json` | [fill] |
| 2026-12-14 | Anandhio | Claude Code | Put our new problem statement (manual voice-over takes too much time) into "What is echo?", the product brief and the README, translated to English | [fill] |
| 2026-12-14 | Anandhio | Claude Code | Added an `npm start` script to `web/` that does the same as `npm run dev` | [fill] |
| 2026-12-14 | Anandhio | Claude Code | Fixed the microphone on phones over the local network: HTTPS dev server with an API proxy (`npm run dev:lan`) and a clear message when the page is not secure | [fill] |
