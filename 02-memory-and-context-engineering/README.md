# 02 — Memory & Context Engineering

> Persistent structured memory is the difference between a chatbot and an agent that doesn't make the same mistake twice.

---

## The naive view

> Just keep the LLM's conversation history. That's the memory.

This works for a 10-minute conversation. It fails for:
- Cross-session continuity (the user comes back tomorrow; the agent has forgotten everything)
- Cross-user knowledge (one user teaches the agent something; another user's agent doesn't benefit)
- Long-running agents (after 100 turns, the context window is full)

What you actually need is **persistent, structured, typed memory** that loads automatically into every session.

---

## Three tiers of context

Context is not one thing. It's three things, layered:

| Tier | Lifetime | Loaded when | Use for |
|---|---|---|---|
| **Project / role identity** | Permanent | Every session start | "You are X. Your default behavior is Y." |
| **Memory** | Persistent across sessions | Every session start | User preferences, learned corrections, project state, references |
| **Task context** | Single session | As needed for the task | The current files, the current question, intermediate state |

Each tier has a different update cadence, a different access pattern, and a different cost model. Conflating them is the source of most context-engineering mistakes.

### Tier 1: Project / role identity

This is the closest thing to a "system prompt" but it's not just a prompt — it's a file the user can edit, version with git, and review.

Contents:
- Who the agent is (e.g., "You are an on-call triage agent for fintech wallet domain")
- What the agent's default behavior is ("Read-only operations only; never modify production state")
- What's explicitly out of scope ("You do not handle code reviews; route those elsewhere")

This file is small (under 100 lines) and stable (changes monthly, not daily). It's the agent's constitution.

### Tier 2: Persistent memory

This is the chapter's main subject. See the [next file](./persistent-structured-memory.md) for the full pattern.

### Tier 3: Task context

The transient stuff. Files the agent has read, intermediate tool outputs, conversation so far. Naturally limited by the context window.

The art is making sure tier 3 stays small. Tier 1 and 2 are constants — they shouldn't compete with the actual work.

---

## The memory pattern: four types

Not all memory is the same. I've found four types that need to be distinguished:

| Type | Example | Decay rate |
|---|---|---|
| **User** | "User prefers Chinese for chat, English for code" | Slow (years) |
| **Feedback** | "Don't use approach X — it caused incident Y. Use Z instead." | Slow (years), but high-impact |
| **Project** | "Current sprint is wrapping up feature F. PR #123 is open." | Fast (weeks) |
| **Reference** | "API endpoint X lives at URL Y; use auth scheme Z." | Medium (months) |

Each type has different:
- **Update frequency** (project updates weekly; user updates rarely)
- **Verification needs** (project memory rots fast; user memory is stable)
- **Audience** (feedback memory is for the agent's own behavior; reference is for tool use)

If you mix them all into one bucket, you lose the ability to manage them differently.

---

## The index pattern

Memory grows. Without organization, you end up with 50 markdown files and no way to find anything.

The pattern:

```
memory/
├── INDEX.md                                    ← Top-level index, always loaded
├── user_locale.md
├── feedback_no_credentials_in_repo.md
├── feedback_use_correct_api_for_x.md
├── project_current_sprint.md
├── reference_account_pool_location.md
├── reference_test_account_format.md
└── ...
```

The INDEX.md is **always loaded** into every session. It contains a one-line pointer to each memory file:

```markdown
- [User locale](user_locale.md) — prefers Chinese for chat, English for code
- [No credentials in repo](feedback_no_credentials_in_repo.md) — HARD RULE: never commit secrets
- [Current sprint](project_current_sprint.md) — feature F shipping next week, PR #123 open
- [Account pool location](reference_account_pool_location.md) — single source at <path>; vault deprecated
```

Each line is under 150 characters: the title, the file, a one-sentence hook describing when to load the full file.

The agent reads the index first, identifies which memories are relevant to the current task, then loads the full files for just those.

### Why this scales

- **Index stays small**: 50 memories = 50 lines, fits in any context window.
- **Selective loading**: only relevant memory consumes tokens.
- **Discoverable**: a human can read the index and see what the agent "knows".
- **Linkable**: memory entries can reference each other.

### Anti-pattern: loading all memory eagerly

Tempting: "let's just load all 50 memories at session start so the agent always has full context."

**Why it fails**: at 50 memories × ~200 lines each, you're consuming 10,000 lines of context every session, most of which is irrelevant. You're also fighting context-window pressure for no reason.

The index pattern lets you be **eager about what the agent knows** (load the index) and **lazy about loading full content** (only when relevant).

---

## The verify-before-use protocol

This is the most important pattern in this chapter. See the [dedicated file](./verify-before-use.md) for details.

The short version: **every memory entry must be timestamped**. Before acting on a claim from old memory, the agent must verify the claim is still true.

The protocol is unforgiving: agents that don't follow it will eventually take actions based on stale information, and the resulting bugs are extremely hard to debug.

---

## The write-discipline problem

The hardest part of structured memory isn't the schema. It's the discipline of **what gets written and when**.

Naive approach: agent writes everything it learns. Result: memory bloats to thousands of entries, most useless.

Strict approach: agent writes nothing unless explicitly told. Result: memory stays empty, you lose all the value.

The middle ground: **write triggered by specific events**, not by every interaction.

### Events that should trigger a memory write

1. **The user corrects the agent** ("no, do X instead"). Write a `feedback` memory.
2. **The user explicitly says to remember something** ("remember that I prefer X"). Write a `user` memory.
3. **The user shares a non-obvious project fact** ("we're freezing merges after Friday"). Write a `project` memory.
4. **The user gives you a stable reference** ("this API lives at <URL>"). Write a `reference` memory.

### Events that should NOT trigger a write

- The agent figures out how to do a task. (That's just successful execution, not new knowledge.)
- The agent reads a file. (The file is the source of truth; don't duplicate.)
- The user asks a question. (The question itself is transient.)

The litmus test: would this information be valuable in **a future session, with no prompt**? If yes, write it. If no, don't.

---

## The maintenance burden

Memory rots. Project memories become obsolete. Reference URLs change. Feedback rules become outdated when the underlying system evolves.

I've found that:
- **Once a month**, sweep the index. Re-verify project entries; archive stale ones.
- **Per session**, when an old memory triggers an action, re-verify before acting. (See `verify-before-use.md`.)
- **Never** auto-prune. Always have a human confirm a memory should be deleted.

The cost of stale memory is high (wrong actions). The cost of deleted valuable memory is also high (re-learning). When in doubt, mark as "deprecated" rather than delete.

---

## What I tell people who are starting

If you're building an agent system and you're not sure where to start with memory, here's the minimum viable version:

1. **One INDEX file**, always loaded.
2. **Four type prefixes**: `user_`, `feedback_`, `project_`, `reference_`.
3. **Every entry has a date.**
4. **Write only on the four events above.**

That's it. Skip schemas, embeddings, vector stores, retrieval. Markdown files in a directory, indexed.

You can always add complexity later (and you probably will, once you hit 200+ entries). But starting simple lets you understand which patterns actually matter for *your* agent before you over-engineer.

In my own system, I've stayed on plain markdown files for ~34 memory entries. I'm watching for the point where retrieval would help. Not there yet.

---

## See also

- [Persistent structured memory pattern (full detail)](./persistent-structured-memory.md)
- [Verify-before-use protocol](./verify-before-use.md)
- [Chapter 05 — Feedback loop](../05-feedback-loop-in-context-rl/) — how user corrections become memory entries
