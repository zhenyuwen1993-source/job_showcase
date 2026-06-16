# Verify-Before-Use

> Memory rots. The protocol that keeps your agent from acting on stale claims.

---

## The problem

Persistent memory is powerful but dangerous. A memory entry written 3 months ago might claim:

> "API endpoint X is at URL Y; pass auth header Z."

…and that may have been true 3 months ago. Today, the endpoint moved, or the auth scheme changed, and the agent confidently acts on stale information.

This is the most insidious failure mode in agent systems with memory. The agent isn't hallucinating — it's correctly retrieving and applying a fact that *used to be true*.

---

## The protocol

Every memory entry must be timestamped (either explicitly in frontmatter or by file modification time).

When the agent retrieves a memory and is about to act on it, it follows this protocol:

```
1. Note the age of the memory.
2. If age > threshold for this memory type, verify before acting.
3. Verify by reading the current state of the underlying truth source.
4. If memory and current state disagree, update or deprecate the memory.
5. Act on current state, not memory.
```

### Thresholds by memory type

| Type | Threshold | Why |
|---|---|---|
| `user` | 12 months | User preferences are stable |
| `feedback` | 6 months | Rules tied to system state; the system evolves |
| `project` | 2 weeks | Sprints change weekly; current-state info rots fast |
| `reference` | 3 months | External APIs change; URLs move |

These aren't hard rules — they're starting points. Tune by domain.

---

## What "verify" means in practice

Verification is *cheap*. The point isn't to do deep validation; it's to catch obvious staleness.

### For `reference` memory ("API at URL X")

- Fetch the URL with a HEAD request. If 404, memory is stale.
- For file paths: check the file exists.
- For service endpoints: a lightweight ping or health check.

Total cost: one HTTP call or one filesystem check. <1 second.

### For `feedback` memory ("don't use approach X")

- Search the codebase for whether approach X still exists.
- If approach X is gone, the rule is moot — deprecate the memory.

Total cost: one grep. <2 seconds.

### For `project` memory ("PR #123 is open")

- Query the git host or issue tracker.
- If PR is merged or closed, update the memory.

Total cost: one API call. <2 seconds.

### For `user` memory

- Generally no verification needed (preferences don't decay).
- But if memory claims "user role is X" and you observe inconsistent behavior, prompt for re-verification.

---

## When verification fails

The protocol when verification reveals the memory is wrong:

```
1. Do NOT silently use the memory.
2. Do NOT silently use the new truth (the user may not realize the change happened).
3. Surface the discrepancy: "memory says X, but I observe Y. I'm going to act on Y. Should I update the memory?"
4. Update the memory if the user confirms (or do it autonomously and tell the user, in auto mode).
```

The key principle: **the user should always know when memory was stale**. Silent corrections erode trust.

---

## A real failure I had

Early on, I had a memory entry describing the auth header an internal API required (a custom header name + a placeholder for the token).

This was true when written. Six months later, the auth scheme changed entirely (to a different protocol), but the memory entry was still there.

Without verify-before-use, my agent kept using the old auth pattern, got 401s, retried, gave up, and produced confusing error messages to the user. The user had to manually figure out that the memory was stale.

After implementing verify-before-use, a session interacting with that API now looks like:

- The agent notices the memory is past its verification threshold for reference-type entries
- It runs a lightweight probe (e.g., a health endpoint with the cached auth)
- The probe fails with a clear "auth scheme deprecated" error
- The agent searches the current documentation for the new auth pattern
- It updates the memory entry and uses the new pattern for this request

The user sees what happened. The memory gets updated. The next session starts from a correct baseline.

---

## Special case: claims about specific files / functions / commits

Memory often references specific code locations:

```
The function `process_payment()` lives in `src/billing/processor.py:42`.
```

This is the most common form of memory-rot in coding agents. Files get renamed, functions get moved, line numbers shift.

The protocol for these:

1. **Before mentioning the location to the user**, verify the file exists.
2. **Before quoting the function**, re-read it to make sure the line number is still accurate.
3. **If location has shifted**, update the memory.

This is annoying but essential. The cost of being wrong about a file location (user goes to the wrong place, complains) is much higher than the cost of one extra file read.

---

## Claims that summarize state (activity logs, snapshots)

Memory like "the codebase has N services" or "we have N test accounts" is a *point-in-time snapshot*.

For these:
- Memory is fine for understanding "what was true at time X"
- Memory is wrong for "what is true now"
- If the user asks about current state, prefer `git log` / `ls` / `count` over recalling the snapshot

The discipline: **memory tells you what was; observe to tell you what is**.

---

## The age-stamp convention

In my memory files, age is implicit via git history (when was this file last modified?) and explicit in the body for important entries via "As of <quarter>" and "Last verified <date>" lines.

The "last verified" line is updated whenever the agent re-verifies. This becomes a small audit trail.

---

## Why this protocol is hard to enforce

Verify-before-use is one of those disciplines that's easy to *describe* and hard to *do consistently*.

The agent will be tempted to skip verification when:
- It's confident in the memory ("I just used this last session, it can't have changed")
- Verification has a non-trivial cost ("if I verify every claim, the session takes 3x longer")
- The user wants speed ("just do it, don't overthink it")

The way to enforce it:
- Build verification into the prompt as a non-negotiable rule
- Make verification *cheap* by design (don't put verification-expensive facts in memory)
- When the agent does verify and finds stale memory, **make it visible** in the response. This trains the user to expect and value verification.

---

## The deeper principle

Memory in agent systems is similar to caches in distributed systems. Both are useful. Both invalidate.

The lesson from decades of cache-coherence work in distributed systems: **caches must have an invalidation strategy from day one**. Adding it later, when the cache is already trusted, is much harder.

The same is true for agent memory. Build verify-before-use as the first thing you build, not the last. If you skip it, you'll discover the need after a painful incident, and retrofitting it requires re-training the agent on every memory entry it has.

---

## Summary

- Every memory entry has an age.
- Past a type-specific threshold, verify before acting.
- Verification should be cheap; structure memory so it is.
- When verification reveals stale memory, surface the discrepancy and update.
- The deeper principle: memory is a cache; caches need invalidation.

This single protocol prevents the most expensive class of agent failures I've seen in production.
