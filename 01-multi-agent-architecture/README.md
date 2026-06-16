# 01 — Multi-Agent Architecture

> The supervisor-specialist pattern, when to nest vs route, and the subtle question of *who owns the context*.

---

## The naive view

> "Multi-agent" sounds like you want many agents. So you spawn five agents in parallel and have them collaborate.

This is wrong, and the reason it's wrong is the most important lesson in this entire portfolio:

**Multi-agent isn't about more models. It's about smaller context windows per specialist.**

Every agent you add must *earn its existence* by either:
1. Owning a tool set that doesn't make sense to share, OR
2. Owning a context that would pollute another agent's reasoning, OR
3. Running in a fundamentally different mode (sync vs async, planning vs execution)

If none of these apply, you don't have a multi-agent system — you have an over-engineered single-agent system that's now harder to debug.

---

## The pattern that works: Supervisor → Specialist

```
                  User Request
                       │
                       ▼
              ┌──────────────────┐
              │  Supervisor      │  ← Lightweight router. Owns no business logic.
              │  Agent           │  ← Decides which specialist(s) to dispatch.
              └────┬─────────────┘  ← Composes specialists' outputs into a response.
                   │
       ┌───────────┼───────────────────────┐
       ▼           ▼                       ▼
   Specialist  Specialist            Specialist
   A           B                     C
   (oncall)    (testing)             (documentation)
       │           │                       │
       ▼           ▼                       ▼
   Tool set    Tool set              Tool set
   A           B                     C
   (RPC,       (UI auto,             (doc gen,
   logs)       fixtures)             search)
```

### What the supervisor does

- Parses the user's intent
- Picks one or more specialists (often just one)
- Hands off — **and gets out of the way**
- Composes specialist outputs if multiple were called

### What the supervisor does NOT do

- Business logic of any kind
- Direct tool calls (except for routing — like looking up which specialist exists)
- Long-term reasoning chains

The supervisor should be **boring**. If your supervisor is interesting, you're building a monolith and calling it a multi-agent system.

### What each specialist does

- Owns a coherent slice of business logic
- Owns its tool set (which can overlap with other specialists' tools — that's fine)
- Has access to a focused, domain-specific context
- Returns a structured result, not just a chat reply

---

## A real case: the on-call triage agent

In production, my on-call agent receives a user ID and a brief complaint ("my withdrawal is stuck"). It must:

1. Determine the user's region (which determines downstream routing)
2. Pull account state
3. Pull balance / payment-instrument / penalty / KYC state in parallel
4. Cross-reference state against known failure patterns
5. Produce a diagnosis with recommended action

### Why this is a single specialist, not five

The naive design would split this into five agents: "RegionAgent", "AccountAgent", "BalanceAgent", "PenaltyAgent", "DiagnosisAgent". This is wrong for three reasons:

1. **The reasoning is sequential by data dependency.** Region → routing → other queries → diagnosis. Five agents with five context windows means five round-trips of context setup. One agent with parallel tool calls is faster and cheaper.

2. **The context is small enough to fit.** All five queries return small JSON objects. There's no token pressure.

3. **The diagnosis step needs all the data.** Splitting it forces you to serialize the intermediate state through the supervisor, which is exactly the pollution we're trying to avoid.

### When I *did* split into multiple specialists

A separate "test pipeline" agent exists because:

1. **It owns UI automation tools** (device farm, ADB, screenshot tooling) that have no business polluting the on-call agent's context.
2. **It runs asynchronously** — minutes of execution, not seconds.
3. **It has a fundamentally different "goal shape"** — verify a known scenario, not diagnose unknown state.

These three differences justify the split. The on-call sub-tasks didn't have these differences, so they stay together.

---

## Routing: when does the supervisor pick agent A vs agent B?

This is where most multi-agent systems silently fail.

### The trap: keyword-based routing

> If the user says "test", route to the test agent. If they say "investigate", route to the on-call agent.

This works for the first 50 user queries and falls apart by query 100. Real users say "can you check why X is broken" and that could be either an on-call investigation, a test scenario verification, or both.

### What works: description-based routing with explicit triggers

Each specialist declares **what kind of request it handles**, with concrete trigger examples. The supervisor reads these declarations and picks based on intent, not keywords.

Example (anonymized):

```markdown
# Specialist: On-Call Triage Agent

## Triggers
- User pastes a user ID and asks about their state
- User reports a customer complaint with a UID
- User asks "investigate" / "check" / "排查" with a UID in context

## Does NOT trigger for
- Test scenarios (use the test pipeline agent)
- Code reviews (no agent for this — fail through to general)
- Documentation lookup (the supervisor handles directly)

## Inputs required
- User ID (numeric, 18-19 digits)
- Optional: complaint description

## Output shape
- Structured diagnosis: { region, account_state, balance, payment_status, kyc_status, diagnosis, recommended_action, escalation_target }
```

The supervisor reads these triggers and picks the specialist whose declared scope best matches the request. If nothing matches, the supervisor falls through to a general-purpose response.

### Anti-pattern: the "I'll figure it out" supervisor

Sometimes engineers want the supervisor to be smart — read the request, plan internally, then call specialists. This is exactly the monolith trap.

**Rule of thumb**: if your supervisor's prompt is longer than 30 lines, you're building a monolith.

---

## Context isolation: who owns what

This is the part nobody talks about and the part that bites everyone.

When specialist A calls a tool and gets a 5KB JSON response, **where does that JSON live**?

### Options (pick one explicitly, don't drift between them)

| Option | What it means | When it's right |
|---|---|---|
| **In the specialist's context** | A reads it, processes it, returns a 1KB summary to supervisor | Most cases. The supervisor doesn't need the raw bytes. |
| **In a shared memory store** | A writes to a key-value store keyed by request_id; B reads same key | Only when downstream specialists need the *exact same intermediate*. |
| **Returned through the supervisor as a structured object** | A returns full JSON; supervisor passes to B verbatim | Only when the supervisor needs to inspect/transform |

I've found that **80% of the time, option 1 is correct**, but engineers default to option 3 because it feels "cleaner". It's not — it pollutes the supervisor's context and forces the supervisor to know about every specialist's data shape.

### A concrete failure I had

Early on, I had a specialist that returned full API response bodies to the supervisor. The supervisor then "decided" what to do based on those bodies. Within a week, my supervisor prompt was 800 lines long, full of conditionals like "if response.field_x is null and field_y is 'pending'…". I had silently built a monolith again.

The fix: make every specialist responsible for its own *interpretation*. The supervisor only sees the interpretation, not the raw data.

---

## How many agents is the right number?

The right number is the number that doesn't change for six months.

If you find yourself adding agents weekly, you're probably:
- Splitting on the wrong axis (functional decomposition instead of context-window decomposition)
- Building one big agent in disguise (each "agent" is just a tool call)

If you find yourself never adding agents, you're probably:
- Building a single agent that's getting too big and too slow

In the system I built, I have **8 agents that have stayed stable for months**. Adding a 9th would have been satisfying in the moment but would have created duplication with an existing one.

The discipline is: **before adding an agent, justify it against the three criteria above** (different tools, different context, different mode). If you can't, extend an existing agent.

---

## See also

- [Patterns: nested skills, sub-tasks, and worktree isolation](./patterns.md)
- [Case study: the on-call agent in depth](./case-study-oncall-agent.md)
- [Chapter 02 — Memory & context engineering](../02-memory-and-context-engineering/) — what each agent should remember between sessions
- [Chapter 04 — Tool use](../04-tool-use-and-orchestration/) — how to keep tool count manageable across many specialists
