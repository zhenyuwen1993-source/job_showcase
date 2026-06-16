# Correction-to-Memory Pipeline

> The mechanical pipeline that turns user feedback into persisted, recallable behavior change.

---

## The full pipeline

```
User message arrives
       │
       ▼
Is there feedback in this message?
       │  yes
       ▼
What kind: correction, confirmation, or new fact?
       │
       ▼
Is it durable (applies beyond this conversation)?
       │  yes
       ▼
Extract: rule + why + when-to-apply
       │
       ▼
Check existing memory: duplicate or update?
       │
       ▼
Write: new file + add index line to MEMORY.md
       │
       ▼
Acknowledge briefly to user
```

Each branch is a decision point. Get any wrong and the loop fails.

---

## Decision 1: is there feedback?

Feedback signals to watch for:

**Corrections (loud):**
- "no", "don't", "stop"
- "that's wrong", "not what I asked for"
- "you keep doing X"

**Corrections (quiet):**
- "actually, let me do that myself"
- "just give me the code, I'll handle it"
- (user reverting your changes in a follow-up)

**Confirmations (loud):**
- "yes, exactly"
- "perfect"
- "that's the right approach"

**Confirmations (quiet):**
- accepting an unusual choice without comment
- moving forward with what you proposed
- (this is the hardest signal to detect)

If you only watch loud signals, you miss half the feedback.

---

## Decision 2: durable or one-off?

Not every correction is durable. Some are situational.

| Type | Save? | Example |
|---|---|---|
| Project-wide preference | Yes | "always use Go's stdlib over external libs" |
| One-off task quirk | No | "for this specific PR, skip the changelog" |
| Pattern across multiple corrections | Yes | "you keep using async when sync is simpler" |
| Reaction to a specific bug | Maybe | Save if the bug class might recur |

The test: "If this conversation ends and a fresh agent picks up tomorrow, would they benefit from knowing this?" If yes, save. If it only matters for the current task, don't.

---

## Decision 3: rule, why, when-to-apply

This is the hardest step.

Bad extraction:

> User: "Don't run the migration script without backing up first."
> Memory: "User wants backups before migrations."

Better extraction:

> Rule: Always run a DB snapshot before any migration script.
> Why: We had a migration that corrupted data last quarter; rolling back required a 4-hour restore from cold backup.
> How to apply: For any script with `migrate` or `schema` in the name, run `db-snapshot` first. Skip only if user explicitly says "no backup needed."

The second version survives edge cases. The first version doesn't tell you what to do when the user says "just run it, it's safe."

---

## Decision 4: duplicate or update?

Before creating a new memory, check the index for a similar one.

```bash
grep -i "migration\|backup" MEMORY.md
```

If a related memory exists:
- **Same lesson** → no-op (you already have it; the recall didn't fire)
- **Related lesson** → update existing entry rather than creating a sibling
- **Contradicts existing** → update existing entry with the newer position

The worst outcome is two entries telling you opposite things — recall fires on both and the agent can't decide.

---

## Why the index entry matters most

A memory file with no index entry is dead. The index is what's always loaded into context — the file itself is loaded on demand.

So the index line is the "trigger". If the line doesn't mention the situation, the agent won't load the file when the situation comes up.

Example of a bad index line:

```
- [Best practices](feedback_best_practices.md) — General guidance
```

This won't trigger on anything specific. The agent sees "best practices" — but for what?

Example of a good index line:

```
- [Don't mock DB in tests](feedback_no_db_mocking.md) — Integration tests must use real DB; prior mock/prod divergence caused incident
```

When the agent is about to write a test, "mock DB in tests" pattern-matches. It loads the file. The lesson applies.

The index line is a trigger phrase. Treat it as a search query that future-you will issue.

---

## When the loop fails

Even with the pipeline, failures happen:

| Failure | Cause | Fix |
|---|---|---|
| Same mistake repeated | Index line too vague to trigger recall | Rewrite the index line with the specific situation |
| Memory exists but wrong | Initial extraction was off | Update the memory; don't accumulate stale entries |
| Memory contradicts itself | Two entries on the same topic | Merge into one entry with the current correct position |
| Memory grows endlessly | Saving every minor preference | Prune quarterly; remove anything that hasn't been recalled |

The pipeline is a process, not a one-shot. It needs maintenance.

---

## Velocity matters

If saving a memory takes 5 minutes (open file, format, link, update index), you won't do it consistently. The pipeline must be cheap enough that you'll run it for every correction.

In my system, saving a memory is one Write call plus one Edit call to MEMORY.md. Under 30 seconds.

If your tool surface makes memory writes slow, fix the tool surface first.

---

## The compound effect

In any single session, the feedback loop saves you maybe 30 seconds of repeated correction.

Over months of sessions, it saves hours per week.

Over years, it builds a personality — an agent that has internalized your specific preferences, your team's incidents, your project's quirks. That's the long-term payoff. Generic agent → personalized agent that knows you.

This is the closest thing to "training" you get without actually fine-tuning the model. And it works.

---

## Generalizable principle

**The cost of saving is small. The cost of not saving is paid every future session.**

When in doubt, save. Pruning later is cheap. Re-learning lessons forever is not.
