# Patterns for Multi-Agent Composition

> Practical patterns I've used in production. Each one has a clear "use this when" and "avoid when".

---

## Pattern 1: Skill nesting (agent calls agent)

### When to use

A specialist needs a capability that another specialist already owns, and the second specialist has non-trivial context-loading or tool-binding cost.

### Example

An on-call diagnosis agent occasionally needs to check whether a UID is a test account (this changes which DB to query). A separate "test account verifier" agent already exists with its own tool binding to the test-account registry API.

Instead of copying that capability into the on-call agent (which would force the on-call agent to know about the test-account registry's auth tokens, schema, etc.), the on-call agent **calls the verifier agent** as a nested sub-task.

### What it looks like in practice

```
oncall-agent (parent)
    │
    ├─ tool: query account state
    ├─ tool: query balance
    ├─ tool: query penalty
    │
    └─ sub-agent: test-account-verifier  ←  nested skill call
        │
        ├─ tool: query test-account API
        └─ return: { is_test: bool, type: enum }

(parent receives the return, continues)
```

### Why nesting beats inlining

- **Tool binding cost is paid once per specialist.** The verifier's auth setup doesn't pollute the on-call agent.
- **The verifier improves independently.** When the test-account API changes, you update one place.
- **The on-call agent's context stays small.** It never has to know what the test-account API looks like.

### When NOT to use it

- When the nested agent's setup cost is higher than the work it does. Sometimes inlining a single tool call is cheaper than spawning a sub-task.
- When you need the parent and child to share intermediate state heavily. Nested calls have isolated contexts by design.

---

## Pattern 2: Worktree isolation for stateful tasks

### When to use

A specialist needs to modify shared state (a git repo, a file system) while another specialist is also running.

### The problem

Two specialists modifying the same git checkout will race. Even if they don't touch the same files, one specialist's `git checkout` will surprise the other.

### The pattern

Each specialist that touches shared state runs in its own **worktree** (an isolated checkout of the same repo, sharing the same underlying object store). This gives each specialist:

- An independent file system view
- An independent branch
- Independent staging / commit state

The shared git object store means commits are visible across worktrees once you push. So specialists can collaborate via PRs / branches, not via mutating each other's working directory.

### What it looks like

```
Specialist A: worktree at /tmp/specialist-a-checkout, branch: experiment-a
Specialist B: worktree at /tmp/specialist-b-checkout, branch: experiment-b
Both pointing to the same .git/ object store.

Specialist A commits → push to remote
Specialist B fetches → can see specialist A's commit
```

### Why this beats locking

- No coordination overhead. Each specialist proceeds without checking on the other.
- Failures are isolated. If specialist A crashes mid-commit, specialist B is unaffected.
- The git history is the audit trail. You can see exactly what each specialist did.

### Trade-offs

- Disk usage doubles (or N-tuples) per worktree.
- You need a cleanup discipline — orphaned worktrees accumulate.

---

## Pattern 3: Background dispatch with notification

### When to use

A specialist runs a long task (>30 seconds) and the supervisor / user doesn't want to block.

### The naive approach

> Just have the agent run synchronously and the user waits.

This fails for two reasons:
1. **Context window pressure**. If the long task generates lots of intermediate output, the agent's context fills up before the task finishes.
2. **The user can't do other work**. The agent monopolizes the supervisor.

### The pattern

The specialist is dispatched to a background runner with a callback:

```
supervisor → dispatch background: "specialist X, task Y, notify when done"
            ← receives task_id
supervisor → handles other user requests
...
specialist X completes → posts to notification channel
supervisor receives notification → integrates result into next user response
```

### Why this works

- The supervisor's context stays clean.
- The user can interact with other capabilities while the long task runs.
- Failures are reported, not silently swallowed.

### Practical caveats

- **Don't poll**. Notifications, not polling loops. Polling wastes tokens and risks the agent missing the result if the poll happens at the wrong time.
- **Use cache windows wisely**. If your runtime has a prompt cache with a fixed time-to-live, structure the wait time around it. Sleeping past the expiry is wasteful; sleeping just under it is optimal.

---

## Pattern 4: Sub-task spawning with isolated context

### When to use

A specialist needs to do **exploratory** work that would otherwise pollute its main context.

### Example

The user asks "how does this system work?". The specialist needs to read 20 files to answer, but only 3 of them will end up being relevant. If the specialist reads all 20 in its main context, it now has 20 files of context for the rest of the conversation.

### The pattern

Spawn a sub-task with a tight prompt: "Read these 20 files, return a 200-word summary." The sub-task's context is discarded after it returns; only the 200-word summary makes it back to the parent.

### Why this matters

- Long-lived agents accumulate context. Without sub-task isolation, every exploration permanently bloats the parent's context.
- Sub-tasks can be parallelized. Three sub-tasks reading three different file sets in parallel is much faster than serial exploration.

### Trade-offs

- Each sub-task pays a context-setup cost (the parent has to describe the task).
- Sub-tasks can't ask the parent clarifying questions; they have to handle ambiguity internally.

---

## Pattern 5: Supervisor as a thin router

### What it means

The supervisor's prompt should describe **what specialists exist and what they handle**, nothing more. It should not contain business logic.

### The smell test

If your supervisor prompt contains conditionals like:

```
If the user mentions "withdraw" and the user_id starts with 7, route to specialist A.
If the user mentions "withdraw" and the user_id starts with 8, route to specialist B.
```

…you've moved business logic into the supervisor. This is wrong.

The right fix: specialist A and B should each declare "I handle withdraw requests for user_id starting with 7" in their own trigger description. The supervisor reads triggers and routes blindly.

### Why this matters

- Specialist behavior should be specified by the specialist, not by the supervisor. Otherwise you can't reason about a specialist in isolation.
- When you add a new specialist, you should NOT need to update the supervisor. You add a specialist with triggers, and routing picks it up automatically.

### The hardest part

Engineers always want the supervisor to be "smart". Resist this. A boring supervisor that just routes is *more* powerful than a clever one, because it scales linearly with the number of specialists.

---

## Pattern 6: Explicit "I don't know" outputs

### The problem

Specialists are tempted to fake confidence. Faced with insufficient data, an agent will hallucinate a plausible answer.

### The pattern

Every specialist's output schema must include a `confidence` or `unknown` field. The specialist's prompt must include:

> "If you cannot reach a confident conclusion, return `{ status: 'unknown', reason: '<why>' }`. Do not guess."

### Why this matters

- The supervisor can route "unknown" outputs to a different fallback specialist or to the human.
- Downstream consumers (other agents, logs, dashboards) can filter out low-confidence results.
- The agent stops hallucinating because the prompt makes "I don't know" a valid output.

### A real case

My on-call agent occasionally encounters a UID that doesn't exist (typo, deleted account, wrong region). Early versions of the agent would invent a plausible diagnosis. After adding the explicit "unknown" output, the agent now returns `{ status: 'not_found', reason: 'no account record across known regions' }` and the supervisor escalates to a human.

---

## Anti-patterns to avoid

### Anti-pattern 1: The "god agent"

One agent that does everything. Has 50 tools. Has a 5000-line prompt. Knows every domain.

**Why it fails**: Context window pressure, tool selection noise (50 tools means the model often picks the wrong one), and debugging is impossible.

**Fix**: Decompose into specialists with smaller tool sets.

---

### Anti-pattern 2: Agents as functions

Treating an agent as a function: input → output, stateless.

**Why it fails**: You lose all the value of persistent memory and context. You're just paying LLM tokens for what should be a deterministic function.

**Fix**: If your agent is stateless and deterministic, it's not an agent — it's a tool. Convert it to a tool call.

---

### Anti-pattern 3: Synchronous chains

Specialist A calls specialist B calls specialist C, each blocking on the previous.

**Why it fails**: Latency adds up. If each agent has 5-second overhead, a chain of 3 is 15 seconds.

**Fix**: Where possible, parallelize. Where sequence is required by data dependency, see if you can fuse the agents (do A, B, C in one specialist that runs the three tool calls in sequence).

---

### Anti-pattern 4: Specialists that need to talk to each other

If specialist A needs to ask specialist B a clarifying question mid-task, you've coupled them.

**Why it fails**: You now have a graph, not a tree. Debugging requires understanding the inter-agent protocol. The supervisor can't even reason about what's happening.

**Fix**: Restructure. Either A and B should be one specialist, or the supervisor should pre-fetch the data A needs from B before dispatching A.

---

### Anti-pattern 5: Hidden state via the environment

Specialist A writes to a temp file; specialist B reads it. Neither agent declares this in its interface.

**Why it fails**: When the file is missing, errors are mysterious. When file format changes, the coupling breaks silently.

**Fix**: Either make the shared state explicit (a typed memory store) or restructure so the data flows through the supervisor.

---

## Putting it all together

The pattern I default to:

1. **Start with one specialist.** Build it well. Make it cover everything you need.
2. **When it gets uncomfortable** (context bloat, tool noise, slow response, hard to reason about), look for the natural seam to split on.
3. **The seam is usually one of**: a different tool set, a different context, a different execution mode.
4. **Split. Verify the supervisor stays boring.** If splitting made the supervisor smarter, you split wrong.
5. **Repeat.** Most of my systems stabilize at 5-10 specialists. More than that, I look for two specialists I should fuse.

The discipline is to **resist adding agents until the pain forces you**, and to **resist making the supervisor smart until the routing logic forces you**.

The systems that scale best are the ones with boring supervisors, focused specialists, and well-defined seams between them.
