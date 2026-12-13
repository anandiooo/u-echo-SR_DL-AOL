# Brief checklist — COMP6826001 final project

What the course brief asks for, and where we stand. Checked on 2026-12-12, and against the training code on 2026-12-13, against `Form Submit Final Project COMP6826001.docx` (not in git). Since 2026-12-13 the "What is echo?" page no longer follows the brief, so this material belongs in the report. Sections (§) are those of the old page: read it with `git show 9c1fb5d:web/src/pages/About.tsx`. Its data is in `docs/experiments.json`.

**Done** = finished · **Partly** = started, with gaps · **Missing** = not started

| Brief section | Status | Where | What is left |
|---|---|---|---|
| 4. Real-world problem | Done | §01 | |
| 5. Dataset | Partly | §02 | Hours, clip length, gender and accent, quality check |
| 5. Data preparation | Done | §02 | |
| 6–7. Model and settings | Done | §03 | The training code is in https://github.com/reygish/voice-over-gan |
| 8. Pretrained models explained | Done | §03 | |
| 9–10. Baseline and at least 2 experiments | Partly | §04 | Baseline (echo-v0), echo-v1, echo-v2 and echo-v3 exist. Echo-v2 changed several parts at once, so add the results of `step2` (no matched pairs) |
| 11. Fitting metrics | Done | §04 | |
| 12. Training and validation curves | Partly | §05 | echo-v0 done. Echo-v3 has training curves only. Echo-v2: get `history.jsonl` from the team's Drive |
| 13. Model comparison and trade-offs | Partly | §05 | Score echo-v0 to echo-v3, kNN-VC and Qwen3-TTS in the same test |
| 14. Error analysis | Partly | §05 | Done per speaker. Listening check is left |
| 15. Robustness | **Missing** | §06 | Run the five conditions in the table |
| 15. Computing cost | Partly | §06 | Time per sentence, RTF and peak GPU memory |
| 15. Scalability, limits, suitability | Done | §06 | Update after the final model |
| 16. App runs **our trained model** | Partly | §07 | Our models (echo-v0 to echo-v3) are in the list, but the default is Qwen3-TTS, which we did not train |
| 17. User testing | **Missing** | §06 | Test with real users, or get the lecturer's approval for another method |
| 18. Technical report | **Missing** | — | Ten chapters, see brief section 18 |
| 19–22. AI usage log and reflection | Partly | §08, `AI_USAGE_LOG.md` | Names, how each output was checked, mistakes found, own decisions |

## Most important first

1. Collect the missing results from `vogan_run/` on the team's Drive: scores of `step1`, `step2`, `step3` and kNN-VC, and the training log of echo-v2. If `step2` was never trained, train it.
2. Make our best model the app's default. The brief says the app must use the model we trained, and that only running a pretrained model does not pass.
3. Measure robustness, speed and GPU memory.
4. Run the user test.
5. Write the report and complete the AI usage log.

Never fill a gap with invented numbers or feedback (brief section 21).
