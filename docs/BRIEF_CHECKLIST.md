# Brief checklist — COMP6826001 final project

What the course brief asks for, and where we stand. Checked on 2026-12-12, and against the training code on 2026-12-13, against `Form Submit Final Project COMP6826001.docx` (not in git). Page sections (§) are on the "What is echo?" page.

**Done** = finished · **Partly** = started, with gaps · **Missing** = not started

| Brief section | Status | Where | What is left |
|---|---|---|---|
| 4. Real-world problem | Done | §01 | |
| 5. Dataset | Partly | §02 | Hours, clip length, gender and accent, quality check |
| 5. Data preparation | Done | §02 | |
| 6–7. Model and settings | Done | §03 | The training code is in https://github.com/reygish/voice-over-gan |
| 8. Pretrained models explained | Done | §03 | |
| 9–10. Baseline and at least 2 experiments | Partly | §04 | Baseline (stages 1 and 2), echo 1 and echo 2 exist. Echo 1 changed several parts at once, so add the results of `step2` (no matched pairs) |
| 11. Fitting metrics | Done | §04 | |
| 12. Training and validation curves | Partly | §05 | Stages 1 and 2 done. Echo 2 has training curves only. Echo 1: get `history.jsonl` from the team's Drive |
| 13. Model comparison and trade-offs | Partly | §05 | Score echo 1, echo 2, kNN-VC and Qwen3-TTS in the same test |
| 14. Error analysis | Partly | §05 | Done per speaker. Listening check is left |
| 15. Robustness | **Missing** | §06 | Run the five conditions in the table |
| 15. Computing cost | Partly | §06 | Time per sentence, RTF and peak GPU memory |
| 15. Scalability, limits, suitability | Done | §06 | Update after the final model |
| 16. App runs **our trained model** | Partly | §07 | Our models (echo 1 and echo 2) are in the list, but the default is Qwen3-TTS, which we did not train |
| 17. User testing | **Missing** | §06 | Test with real users, or get the lecturer's approval for another method |
| 18. Technical report | **Missing** | — | Ten chapters, see brief section 18 |
| 19–22. AI usage log and reflection | Partly | §08, `AI_USAGE_LOG.md` | Names, how each output was checked, mistakes found, own decisions |

## Most important first

1. Collect the missing results from `vogan_run/` on the team's Drive: scores of `step1`, `step2`, `step3` and kNN-VC, and the training log of echo 1. If `step2` was never trained, train it.
2. Make our best model the app's default. The brief says the app must use the model we trained, and that only running a pretrained model does not pass.
3. Measure robustness, speed and GPU memory.
4. Run the user test.
5. Write the report and complete the AI usage log.

Never fill a gap with invented numbers or feedback (brief section 21).
