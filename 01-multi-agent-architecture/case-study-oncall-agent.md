# Case Study: The On-Call Triage Agent

> A real specialist agent built for a high-traffic fintech wallet domain.
> Replaced a ~30-minute human triage flow with a <2-minute automated diagnosis.

---

## The problem

When a customer support representative receives a wallet complaint, the standard triage requires checking:

1. **Region** — is this user in EU, US-TTP, or ROW? Each region has different data centers and different downstream services.
2. **Account state** — open / pending / terminated / restricted.
3. **Balance state** — coins, diamonds, cash, multiple currency types, sometimes negative (chargeback).
4. **Payment instrument state** — KYC complete? PI bound? Verified?
5. **Penalty state** — has this user been flagged for fraud / underage / payment abuse?
6. **Recent transactions** — was there a failed withdrawal, a chargeback, a frozen reward?

A human doing this triage:
- Has to remember which queries to run
- Has to know which region uses which database
- Has to interpret the responses, looking for known failure patterns
- Has to compose a coherent diagnosis from disparate data
- Has to know which escalation team to route to

Time per case: 20-40 minutes for a thorough triage. Most reps were doing 10-15 minutes and missing things.

---

## What I built

A single specialist agent with:
- 5 parallel tool calls (one per data source)
- Region-aware routing logic (the response from query #1 determines which back-end DB to use for queries #2-5)
- Pattern matching against ~12 known failure modes
- Structured output: `{ region, account_state, balance, pi_state, penalty_state, diagnosis, recommended_action, escalation_target }`

Inputs: a user ID.
Outputs: the structured diagnosis above, in <2 minutes.

---

## The architecture

```
User Query: "investigate <UID>"
                │
                ▼
        ┌─────────────────────────────┐
        │  On-Call Specialist Agent   │
        └─────────────┬───────────────┘
                      │
                      ▼
          Tool: query user region
                      │
                      ▼
        (region → routing decision)
                      │
        ┌─────────────┼─────────────────┬──────────────┐
        ▼             ▼                 ▼              ▼
   query account  query balance    query PI       query penalty
   (region-      (region-          (cross-        (cross-
   specific DB)  specific RPC)     region API)    region API)
        │             │                 │              │
        └─────────────┴────────┬────────┴──────────────┘
                               │
                               ▼
              Pattern matcher
              (12 known failure modes)
                               │
                               ▼
              Structured diagnosis
              + recommended action
              + escalation target
```

### Key design decisions

#### 1. Region is queried first; everything else is parallel after

The region query is on the critical path. Once it returns, the routing decision is made, and the next four queries fan out in parallel.

This took experimentation. My first version queried everything in parallel. That failed for cross-region users — the queries would hit the wrong DB and return "user not found" even though the user existed.

**Lesson**: when downstream routing depends on a single piece of data, isolate that query and don't parallelize past it.

#### 2. Pattern matching is in the prompt, not in code

The agent's prompt includes a markdown table of 12 known failure patterns:

```markdown
| Symptom combination | Likely diagnosis | Recommended action |
|---|---|---|
| account_state=READY, balance=NEGATIVE | Chargeback occurred | Explain to user, no escalation |
| account_state=READY, balance=0, withdraw_failed | KYC re-verification needed | Escalate to KYC team |
| penalty_state=ACTIVE | User flagged | Do NOT escalate; respond per policy |
| (etc.)
```

The agent reads this table and pattern-matches the user's state to a row.

**Why not in code?** Because patterns change. New failure modes get discovered weekly. Keeping them in the prompt means the on-call lead can edit the table without a deploy.

**The trade-off**: the prompt grows. After 6 months, the table is ~50 rows. I'm watching for the day it gets unwieldy; my plan when it does is to move it to a structured KB and have the agent retrieve relevant rows based on state. Not there yet.

#### 3. Explicit "unknown" output

If the state doesn't match any pattern, the output is:

```
{
  status: "unknown",
  region: "...",
  raw_state: { ... },
  reason: "no matching pattern; recommend human triage"
}
```

This is non-negotiable. Without it, the agent will invent diagnoses for unknown patterns. With it, the supervisor knows to escalate to a human and the on-call lead knows to add a new pattern to the table.

#### 4. The agent does NOT take write actions

The agent only **reads** and **recommends**. It never refunds, unbans, adjusts accounts. The recommended action is always a human-readable instruction ("escalate to team X", "explain Y to user", "verify Z and retry").

**Why**: blast radius. If the agent has write access, a hallucination can damage real accounts. By restricting it to reads, the worst case is "agent gave wrong advice", which a human can catch.

This is a deliberate restriction. As we accumulate more confidence in pattern recognition, we may grant narrow write access for specific high-confidence patterns (e.g., "if symptom is X, unfreeze automatically"). But we'd never grant general write access.

---

## Results

| Metric | Before | After |
|---|---|---|
| Median triage time | ~25 min | ~90 sec |
| Coverage (% of complaints triaged) | Whoever the rep happens to be | 100% if agent is in path |
| Missed escalation (human forgot) | ~10% of cases | <1% of cases |
| Pattern coverage | Tribal knowledge in rep heads | 50+ documented patterns |

The "missed escalation" number is the one I'm most proud of. The agent's structured output forces it to fill in the `escalation_target` field. Reps used to forget this; the agent never does.

---

## What I'd do differently

### 1. Add a "low confidence" tier earlier

I went straight from "confident diagnosis" to "unknown — escalate to human". A middle tier ("I think it's X but I'm only 60% sure, please verify") would have caught more edge cases earlier.

### 2. Build the pattern table as a query, not a prompt

The 50-row pattern table works today but is approaching the limit. I should have built it as a small retrieval system from day one. The migration when I do build it will be painful.

### 3. Surface the raw state more aggressively

Reps started asking for the raw API responses, not just the diagnosis. I added them as an appendix to the output, but reps weren't reading them. I should have made the raw state the primary output with the diagnosis as a summary. Reps trust raw data more than agent-generated interpretation.

---

## Generalizable principles

### 1. Latency-critical agents need a routing-then-parallel pattern

If your agent has one query that gates the others (like region → routing → fan-out), don't pretend it can all run in parallel. Pay the round-trip cost for the gating query, then go wide.

### 2. Knowledge that changes weekly belongs in prompts

If the failure patterns change weekly (because the business evolves), embed them in the prompt where they're editable. If they change yearly (like API endpoints), embed in code.

### 3. Restrict to reads first; earn write access incrementally

Read-only agents have small blast radius. Once you have months of low-error read operation, you can incrementally grant write access for high-confidence narrow patterns. Never start with write access.

### 4. Structured output beats free-form text

Forcing the agent to output a typed structure (with required fields like `escalation_target`) catches bugs that free-form output hides. The agent literally cannot forget to specify the escalation if the schema requires it.

### 5. The "unknown" output is critical

Most agent failures I've seen come from agents that hallucinate confident answers. Building "I don't know" as a first-class output, with an explicit prompt instruction to use it, eliminates this class of failure entirely.

---

## How this generalizes beyond on-call

This pattern — *parallel diagnostic agent with structured output and explicit uncertainty* — applies to:

- **Production incident analysis**: parallel queries to logs/metrics/traces, pattern match against known incidents
- **Code review**: parallel checks for style/security/performance, structured findings list
- **Security investigation**: parallel queries to SIEM/firewall/auth, structured threat assessment
- **Test failure triage**: parallel pulls of test logs/recent commits/known flaky tests, structured root cause hypothesis

The underlying shape is the same: one gating query, parallel fan-out, pattern match, structured output, explicit unknown.

I've now built variants of this pattern three times across different domains. The first took 2 weeks. The third took 2 days. The pattern transfers.
