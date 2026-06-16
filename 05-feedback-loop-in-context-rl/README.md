# 05 — Feedback Loop & In-Context Learning

> Agents that don't learn from their mistakes will keep making them. This chapter is about building the loop that turns single corrections into durable behavior change.

---

## The problem

You correct an agent once. It does the right thing this turn.

Next session, fresh context — it makes the same mistake again. You correct it. Next session, same mistake.

This is the most expensive failure mode in agent operations. Corrections that don't persist are corrections that have to be repeated forever.

The fix is a deliberate feedback loop: **correction → memory write → recall on next relevant turn → behavior change**.

---

## The four stages of the loop

```
1. User gives feedback (correction or confirmation)
2. Agent identifies the durable lesson within the feedback
3. Agent writes a memory entry capturing the lesson
4. On future turns, the memory is recalled before the relevant action
```

Each stage has failure modes:

| Stage | Failure | Symptom |
|---|---|---|
| 1 | User stays silent on a mistake | Agent thinks it's doing fine |
| 2 | Agent saves the wrong lesson | Memory stores task-specific noise |
| 3 | Memory entry is too vague to apply | Recall doesn't trigger |
| 4 | Memory not loaded at the right moment | Mistake repeats |

---

## Stage 2: extracting the lesson

When a user says "no, don't do X", there are three things you might save:

1. **The specific instance** ("don't run rm in /tmp at 3pm Tuesday")
2. **The general pattern** ("never use destructive commands without confirming")
3. **The reason behind it** ("destructive commands without confirmation caused a data loss last quarter")

Option 1 is too narrow — won't apply next time.
Option 2 is too broad — applies but doesn't help with edge cases.
Option 3 is the right level — gives you the *why*, so future-you can judge edge cases.

Always extract the *why*. Without it, the memory is a rule without context, and rules without context don't survive edge cases.

---

## Stage 3: writing the memory

The memory entry must be:

- **Specific enough** to apply to recognizable situations
- **General enough** to apply beyond the one instance
- **Self-contained** (a future agent reads it cold, no context)
- **Includes the why** (so judgment is possible at edge cases)

A good entry has:

```yaml
---
name: <short name>
description: <one-line, used for recall decisions>
type: feedback
---

Rule: <the rule itself>

Why: <the reason — usually an incident or strong preference>

How to apply: <when this triggers, where it applies>
```

A bad entry:

```
"User said don't do X"
```

That's a log line, not a memory. It doesn't help future-you decide what to do.

---

## Stage 4: recall at the right moment

A memory that exists but isn't recalled is dead weight.

The MEMORY.md index is loaded into every conversation. So the agent always sees:

```
- [No mocking in tests](feedback_no_mocking.md) — Tests must hit real DB; mock/prod divergence caused prior incident
```

When the agent is about to write a test, the index line should trigger the recall. The agent reads the full entry, applies the lesson.

For this to work, the index line must be:
- **Specific in subject** ("mocking in tests" not "testing best practices")
- **Concrete in outcome** ("must hit real DB" not "follow testing conventions")
- **Brief** (under 150 characters — long lines get truncated)

---

## Confirmations matter as much as corrections

A subtle failure mode: only saving corrections.

If you only save things the user pushed back on, you learn what to *avoid* but never learn what to *keep doing*. Over time, you drift toward over-cautious behavior — you've internalized all the "don'ts" but none of the "yes, that was right."

So: save confirmations too.

When the user says "yes, exactly" or accepts an unusual choice without pushback, that's a signal that approach was right. Save it as a validated pattern.

```yaml
Rule: When refactoring this area, prefer one bundled PR over splitting

Why: User confirmed this was the right call — splitting would be churn

How to apply: For refactors in this directory, default to bundled. Verify with user before splitting if scope is large.
```

Without this, you'll keep second-guessing decisions the user has already endorsed.

See [correction-to-memory-pipeline.md](./correction-to-memory-pipeline.md) for the detailed pipeline.

---

## Case study

The most successful application of this loop in my system was a security guard that learned from a single incident. See [case-study-secret-guard.md](./case-study-secret-guard.md).

The short version: one secret leak, one correction, one memory entry, plus one hook. The combination meant the failure became literally unrepeatable — not just less likely. That's the goal of the feedback loop.

---

## Generalizable principles

1. **Corrections are training data**, not just course-corrections. Save them.
2. **Confirmations are training data too.** Save the wins, not just the losses.
3. **Always save the why.** Rules without reasons don't survive edge cases.
4. **The index line is the recall trigger.** If it's vague, the memory won't fire when needed.
5. **Pair memory with mechanism.** A guard hook + memory entry is stronger than either alone.

---

## See also

- [Correction-to-memory pipeline](./correction-to-memory-pipeline.md)
- [Case study: secret-guard](./case-study-secret-guard.md)
- [Chapter 02 — Memory](../02-memory-and-context-engineering/) — the storage layer this loop writes to
