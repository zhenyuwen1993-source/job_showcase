# End-to-End Template Pipeline

> The structure of a real production test pipeline. 7 stages, 3 hours end-to-end, replaces 1-2 days of manual work per run.

---

## The use case

Validate that a specific business template works correctly across many user accounts. The validation involves:

1. Finding which accounts are eligible
2. Calling the read APIs to fetch records
3. Driving the mobile app to verify records render correctly
4. Capturing screenshots as evidence
5. Verifying localized text is correct in each region
6. Producing a structured report

Done manually: 1-2 engineer-days per template. Done weekly: an engineer's full week, every week. Unsustainable.

Done as a pipeline: 3 hours of compute, near-zero human time except for checkpoints.

---

## The 7-stage shape

```
Stage 1: Log search        (find recent activity for this template)
   │
   ▼
Stage 2: Extract           (parse account IDs and parameters from logs)
   │
   ▼
[CHECKPOINT: confirm accounts before bulk write]
   │
   ▼
Stage 3: Save              (write extracted records to test pool)
   │
   ▼
Stage 4: Read tests        (call read APIs, verify data integrity)
   │
   ▼
Stage 5: UI automation     (drive mobile app, capture screenshots)
   │
   ▼
Stage 6: Translation check (verify localized strings match expected)
   │
   ▼
Stage 7: Report            (assemble structured report)
```

Each stage is implemented as either a tool call or a sub-agent. The supervisor orchestrates and persists state between stages.

---

## Stage details

### Stage 1: Log search

```
Input: template_id, time range, region/IDC
Action: query log search service for successful calls to the relevant API
Output: list of raw log entries
Failure mode: query returns too many or too few results
Mitigation: configurable result cap; checkpoint if outside expected range
```

### Stage 2: Extract

```
Input: raw log entries
Action: parse structured fields (account ID, parameters, timestamp, region)
Output: deduplicated list of test cases
Failure mode: log format changes
Mitigation: parser is small and obvious; failures are loud
```

### Checkpoint

```
Surface: "Found N candidate accounts. Proceed to save?"
User sees: list of accounts + sample parameters
Action: user confirms; pipeline resumes
```

This is the only checkpoint where the pipeline actually pauses. Everything else proceeds without intervention.

### Stage 3: Save

```
Input: list of test cases
Action: write each to the test pool file (idempotent — skips duplicates)
Output: pool file with N records
Failure mode: write conflicts
Mitigation: file lock + atomic rename
```

### Stage 4: Read tests

```
Input: pool file
Action: for each record, call the read API; verify response matches expected
Output: pass/fail per record
Failure mode: API errors, region issues, missing data
Mitigation: per-record retry (3 attempts); collect failures into report
```

### Stage 5: UI automation

```
Input: pool file + read test results
Action: drive mobile app via remote device farm
  - Open the relevant screen
  - Find the record by matching specific field
  - Capture screenshot
  - Verify rendering (no crashes, no fallback UI)
Output: screenshot per record + UI test result
Failure mode: device unavailable, app crash, UI changed
Mitigation: device pool with retries; UI assertions are loud
```

This is the slowest stage — about 60% of total runtime.

### Stage 6: Translation check

```
Input: pool file + region info
Action: pull localized strings for each region, verify they match expected
Output: localization pass/fail per region
Failure mode: missing translations
Mitigation: report missing translations; do not fail pipeline
```

### Stage 7: Report

```
Input: all prior stage outputs
Action: assemble structured report:
  - Headline: X tests, Y APIs, Z% pass
  - Per-account breakdown
  - Per-feature breakdown
  - Screenshot gallery
  - Failure log
Output: formatted report posted to team chat + artifact in storage
```

---

## State persistence

After every stage, state is written to disk:

```
pipeline_workspace/
├── 01_logs.json
├── 02_extracted.json
├── 03_pool.json
├── 04_reads_results.json
├── 05_ui_results.json
├── 06_translation_results.json
├── 07_report.md
└── pipeline_state.json    ← current_stage: 5
```

If the pipeline crashes at stage 5, resuming starts from stage 5 — no need to re-run 1-4.

This matters because stage 5 (UI automation) is the longest, and stage 1 (log search) is the most rate-limited. You really don't want to redo them.

---

## Failure handling

| Failure | Pipeline behavior |
|---|---|
| Log search returns 0 results | Stop, surface to user (probably wrong template ID) |
| Log search returns 1000+ results | Stop at checkpoint, ask user to narrow |
| Read API fails for 1 record | Mark that record failed, continue with others |
| Read API fails for >50% of records | Stop, surface (probably auth/region issue) |
| UI device unavailable | Wait, retry, swap devices |
| UI assertion fails for 1 record | Mark failed, screenshot for diagnosis, continue |
| Translation missing | Mark missing, do not fail (translations lag deploys) |

The principle: **isolated failures should not kill the pipeline**. Systemic failures should stop and surface.

---

## Time budget

| Stage | Time | % of total |
|---|---|---|
| 1: Log search | 5 min | 3% |
| 2: Extract | 1 min | <1% |
| Checkpoint | (variable, user) | — |
| 3: Save | 1 min | <1% |
| 4: Read tests | 20 min | 11% |
| 5: UI automation | 120 min | 67% |
| 6: Translation check | 10 min | 6% |
| 7: Report | 5 min | 3% |
| Overhead | ~20 min | 10% |
| **Total** | **~3 hours** | |

UI automation dominates because each screen takes time to load + verify. This is the optimization target — if the pipeline needs to be faster, batch UI tests in parallel across multiple devices.

---

## Why this shape worked

The pipeline shape evolved through several iterations. What survived:

1. **Sequential by default, parallel only where measured wins**. Premature parallelism caused more bugs than it saved time.
2. **Persist after every stage**. The number of times this saved hours of re-run cannot be overstated.
3. **One checkpoint, not many**. Multiple checkpoints make the pipeline feel slow and high-touch.
4. **Report formatting is its own stage**. Don't intermix data collection and presentation.
5. **The pipeline owns the artifacts**. Pipeline output goes to a known location, not scattered files.

---

## What I would do differently

If I were redesigning from scratch:

1. **Make stage 5 (UI) optional**. Many runs don't need screenshots; making them optional would let "data-only" runs finish in 30 minutes instead of 3 hours.
2. **Add a "dry-run" mode**. Run all stages but skip writes / UI / report. Useful for testing pipeline changes.
3. **Make the checkpoint configurable**. For trusted users with verified parameters, allow checkpoint-skip via flag.

---

## Generalizable principles

1. **Make every stage standalone**. A stage should be runnable and testable in isolation.
2. **Persist between stages**. Resumability is the difference between robust and brittle.
3. **One natural checkpoint**, not many forced ones. Trust the pipeline within bounds.
4. **Isolated failures continue, systemic failures stop**. Distinguish them in stage logic.
5. **Optimize the bottleneck stage first**. In my case, UI automation was 67% of runtime — that's where time savings live.

A pipeline like this is a serious engineering investment — usually 2-4 weeks of build time. But once built, it runs every week for years, and you reclaim 1-2 days per run. The math is overwhelmingly in favor.
