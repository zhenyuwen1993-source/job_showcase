# 06 — Automation Pipelines

> The transition from "agent that answers questions" to "agent that runs end-to-end workflows" is where most of the operational value lives.

---

## Why pipelines, not chats

A chat-based agent is reactive: you ask, it answers. Useful, but bounded by your patience to type.

A pipeline-based agent is proactive: you give it a high-level goal and it executes the entire workflow, only surfacing decisions that need a human.

The shift matters because:

- **Throughput**: a pipeline can do 8 hours of work overnight. A chat agent does what you have time to drive.
- **Consistency**: a pipeline runs the same steps every time. A human (or chat agent) drifts.
- **Composability**: pipelines can be triggered by webhooks, schedules, or other pipelines. Chats can't.

The interesting agentic systems are pipelines with chat as the *interface*, not chats with tools as the *capability*.

---

## What a pipeline looks like

```
Trigger (manual, schedule, webhook, upstream pipeline)
   │
   ▼
Step 1: gather inputs (query DB / fetch logs / read config)
   │
   ▼
Step 2: transform (parse / aggregate / decide)
   │
   ▼
Step 3: act (call APIs / drive UI / write data)
   │
   ▼
Step 4: report (save artifacts / post to chat / open ticket)
   │
   ▼
Done
```

Each step is itself a tool call (or a sub-agent invocation). The whole thing runs without human intervention unless a checkpoint surfaces a decision.

---

## Checkpoints — the only manual touchpoints

A fully automated pipeline is rarely the goal. Most pipelines need 1-3 checkpoints where a human approves a decision.

Examples:

- "Found 47 candidate test cases — confirm before running?"
- "Detected this is a write operation — confirm target environment?"
- "Pipeline output suggests action X — proceed?"

The checkpoint is the trust contract. Inside the checkpoint boundary, the pipeline acts without asking. At the checkpoint, it waits. After approval, it acts again.

**Design tip**: make checkpoints natural decision points, not arbitrary "are you sure" prompts. The user should *want* to be asked at this point — not feel like they're being interrupted.

---

## The pipeline I run most

A test-execution pipeline that goes from "here's a template ID" to "here's a fully-formatted report of triple-digit test results, all UI-validated, with screenshots":

```
1. Log search: find recent successful calls with this template
2. Extract: parse out the relevant accounts and parameters
3. Save: write to a structured pool file
4. Read tests: call the read APIs for each saved record, verify
5. UI automation: drive the mobile app, validate each record appears correctly
6. Translation: pull any user-facing strings, verify localization
7. Report: format results into a structured report (pass/fail/screenshots)
```

End-to-end runtime: 3 hours for ~30 accounts.

Equivalent manual time: 1-2 days per run, with much higher error rate.

See [end-to-end-template-pipeline.md](./end-to-end-template-pipeline.md) for the structure of this pipeline.

---

## Pipeline composition

Pipelines compose two ways:

### Sequential composition

Pipeline A's output is Pipeline B's input. Triggered by completion.

```
Pipeline A: collect raw data
   │ artifact: data.json
   ▼
Pipeline B: analyze data.json → produce report
```

### Parallel composition

A supervisor pipeline spawns multiple workers, then aggregates.

```
Supervisor pipeline
  ├── Worker A (account batch 1)
  ├── Worker B (account batch 2)
  └── Worker C (account batch 3)
       │
       ▼
   Aggregate results
```

Both are valuable. Sequential for clean handoffs. Parallel for throughput.

---

## Idempotency and reentrance

A pipeline that can't be safely re-run is brittle. Every step should be idempotent or have a clear "already-done" check.

```
Step: save record to pool

Bad: blindly append (re-run creates duplicates)

Good: check if record exists, skip if so (re-run is a no-op)
```

This is identical to good engineering practice — but agents make it more important because they retry more.

---

## State persistence

Pipelines must save intermediate state. If step 5 of 7 fails, you don't want to redo steps 1-4.

```
Pipeline workspace/
├── 01_raw_input.json       ← step 1 output
├── 02_extracted.json       ← step 2 output
├── 03_pool_saved.json      ← step 3 output
├── 04_reads_results.json   ← step 4 output
├── 05_ui_pending.json      ← step 5 started, failed here
└── pipeline_state.json     ← which step we're on
```

Resuming = re-running from `pipeline_state.json` checkpoint. No need to start over.

---

## Reporting

The output of a pipeline is the artifact, but the report is what the user reads.

Reports should:
- Lead with the **headline** ("158 tests, 100% pass")
- Then give **breakdown** (per-account, per-feature)
- Then provide **artifacts** (links to logs, screenshots, raw data)
- End with **next actions** ("re-run failed cases" / "open ticket" / "done")

A report that buries the headline at the bottom is unread.

---

## When pipelines fail to deliver

Pipelines have real costs:

| Cost | Description |
|---|---|
| Initial design | A pipeline takes 2-3x longer to build than the equivalent one-off task |
| Maintenance | When the underlying system changes, the pipeline breaks |
| Debugging | A failed pipeline is harder to diagnose than a failed chat session |
| Trust | If the pipeline is wrong once, you'll babysit it forever |

Pipelines win when:
- The workflow runs **at least weekly**
- The workflow has **clear inputs/outputs**
- The cost of being wrong is **bounded** (you can re-run, or roll back)

Pipelines lose when:
- One-off tasks (chat is faster)
- Exploratory work (chat allows pivoting)
- High-blast-radius writes (humans should drive)

---

## Generalizable principles

1. **Pipelines turn agents from assistants into operators.** Chat is the interface; the pipeline is the value.
2. **Checkpoints are the trust contract.** Design them carefully — they're where humans engage.
3. **Idempotency is mandatory.** Agents retry. Non-idempotent steps cause corruption.
4. **State persistence enables resumption.** Without it, every failure is a full restart.
5. **Reports are read; logs are not.** Format the human-facing output as deliberately as the agent-facing artifacts.

---

## See also

- [End-to-end template pipeline](./end-to-end-template-pipeline.md) — concrete example with 7 stages
- [Chat-mining workflow](./chat-mining-workflow.md) — pipeline for harvesting structured knowledge from chat history
- [Chapter 01 — Multi-agent](../01-multi-agent-architecture/) — when pipeline stages become sub-agents
