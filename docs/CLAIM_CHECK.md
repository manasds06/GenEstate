# Claim check: keep it, and how to get data for a local judge

Written 2026-12-24.

## Decision: keep check and rewrite, with a stronger checker

The November eval could not settle this. It compared two separate sets of drafts (1.6% against 1.5%), so random differences between drafts hid any effect. It also described Gemini 2.5 Flash. Google retired that model on December 1 and now [answers those calls with 3.5 Flash-Lite](https://ai.google.dev/gemini-api/docs/deprecations).

The December test applied the step to the same drafts:

- 45 drafts for properties p16–p30, written by 3.5 Flash-Lite. The email prompt was changed the same day using p01–p15 only.
- Every draft, and every piece a checker rewrote, was judged by Gemini 3.1 Pro.

| Checker | Flags left | Real ones | Pieces better / worse | Median time added | Longest |
|---|---|---|---|---|---|
| None | 17 of 587 claims | 10 | – | – | – |
| 3.5 Flash-Lite | 14 | 7 | 2 / 0 | 1.4 s | 3.9 s |
| 3.8 Flash | 10 | 4 | 4 / 0 | 11.1 s | 38.9 s |

"Real" leaves out seven flags that are not errors: five for "representing the seller", which is true of the listing agent, and two for unfilled `[Agent Name], [Brokerage]` slots. That call was made by hand after seeing the results. The facts given to the judge now state the first point.

Why keep it:

- With 3.8 Flash it removed 6 of 10 real problems and made no piece worse. Everything it flagged, Pro flagged too.
- Its time cost is now about 11 s, not the 20 to 27 s measured in November.
- What it cannot fix it shows to the agent, which matters under RECO advertising rules.

How sure this is: not very. Four pieces improved, on 15 properties. Resampling properties gives a change between 14 fewer flags and none. Revisit if a larger paired run shows no gain.

Reproduce it from `backend/`:

```bash
CLAIM_CHECK_ENABLED=false python -m evals.run_claim_eval --tag lite-drafts --offset 15 --gen-only
python -m evals.run_claim_eval --tag lite-drafts --offset 15 --judge-only
python -m evals.run_rewrite_eval --drafts lite-drafts --tag lite-fixed-by-3.8 --checker gemini-3.8-flash
python -m evals.run_rewrite_eval --drafts lite-drafts --tag lite-fixed-by-3.8 --reuse
python -m evals.run_claim_eval --tag lite-fixed-by-3.8 --offset 15 --judge-only
```

## Invented market claims in emails

The email prompt asked for "one specific data point (price, market stat, days on market)", and the example emails are full of demand claims. It also never said who the email was for. On p16–p30, Pro flagged 4 such claims in 15 emails from the old prompt and none from the new one.

## Proposal: enough negative examples for a local judge

### Result, January 2027: better than untrained, not good enough to use

All 600 pieces are judged. A small entailment model (`cross-encoder/nli-deberta-v3-small`) was trained on a laptop with no API calls. Each run, its epoch and its threshold were chosen on the 20 validation homes, then scored once on the 40 test homes: 592 sentences, 30 of them flagged by Gemini 3.1 Pro.

| Model | Validation: caught / flagged | Test: caught / flagged | Test average precision |
|---|---|---|---|
| Untrained | 10 of 12 / 122 | 19 of 30 / 251 | 0.08 |
| Made-up errors only | 1 of 12 / 1 | 0 of 30 / 1 | 0.10 |
| Made-up and real errors | 10 of 12 / 11 | 15 of 30 / 28 | 0.60 |

- **The target was missed.** It was 90% precision. The best model reached 54% on the test homes (95% interval 32% to 73%) and caught 50% (31% to 69%), so the app keeps its current checker. Validation looked much better than test; with 12 errors it was too small to trust.
- **Real errors are what taught it.** With only removed facts and changed numbers it learned to spot those and almost nothing the writer really gets wrong. By the rule below, that approach stops here. Training saw 281 sentences with real errors, 85 of them from the earlier evals.
- **It learned recurring phrases.** It catches "fully renovated", "moves quickly" and "throughout". It misses "built-in" added to a wine fridge or sauna, "open layout" and "quiet neighborhood".
- **Some of the 13 false alarms look like the judge's misses.** One is "properties of this caliber move fast", which Pro flagged in other pieces. They still count as false alarms here.
- **Not compared with 3.8 Flash** on these homes, because that needs paid calls.
- **Still to do:** a person labels 50 test claims: the 30 flagged ones and 20 others, in random order. Until then every label here comes from an AI.

Numbers: `backend/evals/judge_data/local_judge_results.json`. Weights are not in the repository. From `backend/`:

```bash
python -m evals.judge_data.build_examples
uv venv --python 3.12 .venv-judge
uv pip install --python .venv-judge/bin/python torch transformers sentencepiece protobuf scikit-learn
.venv-judge/bin/python -m evals.judge_data.train_local train --tag all --data all   # about 30 minutes on an M5
.venv-judge/bin/python -m evals.judge_data.train_local test --tag all
python -m evals.judge_data.human_labels make    # the labelling page
python -m evals.judge_data.human_labels score
```

Gemini 3.1 Pro labelled 80 of the made examples without seeing our labels and agreed on 78. That is another AI model, not a person.

### Plan

The three November runs hold 92 flagged claims in 3,324, from only 30 properties. That is too few to train on and too few properties to test on.

**1. Split by property first.** Write about 200 new made-up properties and assign each to train (140), validation (20) or test (40) before generating any copy. Every claim follows its property. The existing 30 were used to tune prompts and judge rules, so they go in train only.

**2. Training negatives, mostly without judge calls: remove a fact.** Take a claim the judge marked supported by one listed feature, delete that feature from the facts, and the claim becomes unsupported. The saved judgments already hold 677 such claims, 262 of them distinct, from 28 properties. Changing a number gives contradictions the same way. Drop any case where another fact still supports the claim.

**3. Natural negatives.** Run the original November prompt, which made more errors, on the train properties. At its rate of about 2 flagged claims per listing, 140 listings give roughly 270 more. Judging them takes 420 Pro calls, or about 4 days at 100 to 150 a day.

**4. A test set that looks like real use.** Use only the current prompt and only natural errors on the 40 test properties. Judge all 120 pieces with Pro. Then a person labels about 150 claims without seeing the verdicts: every flagged one plus a random sample of the rest. No human has checked this judge yet, so this step matters most.

**5. Train on sentences, not extracted claims.** A sentence is flagged if any claim in it is. The local model then needs no separate claim-extraction step. Start from a small pretrained entailment model.

**6. Decide in advance what counts as success.** On the test set, the local model should catch at least as many real problems as 3.8 Flash at 90% precision. At about 0.7 real errors per listing, 40 test listings hold only about 27, so expect wide intervals; add test properties if the result is close. If fact removal alone does not beat an untrained entailment model on validation, stop there.

Total: about 600 Pro calls over 4 to 6 days, plus about an hour of human labelling.
