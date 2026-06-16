# 04 — Tool Use & Orchestration

> At hundreds of tools, naive eager loading kills you. Lazy schema loading, intent-based discovery, and explicit tool boundaries are what make scale work.

---

## The problem at scale

A single agent with 5 tools is easy. Pass all 5 schemas in the system prompt; the LLM picks the right one.

A specialist agent with 30 tools is harder but still works.

An ecosystem with 200+ tools (across many specialists) breaks the naive approach in three ways:

1. **Schema bloat**: 200 tool schemas in the prompt is many thousands of tokens. You pay for them every turn, even when 99% are irrelevant.
2. **Tool selection noise**: the model has to pick from 200 options. Wrong picks happen more often.
3. **Cognitive load**: even for humans reading the agent's prompt, 200 tool descriptions is unreadable.

The fix is **lazy loading**: tool schemas are not loaded until the agent decides to use them.

---

## The lazy-loading pattern

```
1. Agent starts with a *catalog* of tools — name + one-line description, no full schema.
2. When the agent decides to use a tool, it issues a "load schema for tool X" request.
3. The runtime returns the full schema; the agent now has it for this turn.
4. The agent invokes the tool with proper arguments.
```

The agent pays for tool schemas only for the tools it actually uses. The catalog is small (one line per tool); the schemas are large but loaded on demand.

See [lazy-tool-loading.md](./lazy-tool-loading.md) for the full pattern.

---

## Intent-based tool discovery

How does the agent know which tool to load when there are 200 options?

The catalog must support **intent-based search**. Each tool's catalog entry includes:

- Tool name
- One-line description
- Trigger phrases ("use when user asks about X", "trigger on phrases like Y")
- Domain tags

The agent's discovery prompt is:

> "Search the tool catalog for a tool matching: <task description>"

The runtime returns matching tools. The agent picks one and loads its schema.

This is just RAG-over-tools. It scales to thousands of tools.

---

## Tool boundaries (which agent owns which tools)

In a multi-agent system, you must decide: which specialist owns which tools?

### Default: per-specialist tool ownership

Each specialist has its own bound set of tools. Specialist A has tools 1-15. Specialist B has tools 16-30. No overlap (in the default case).

### When tools overlap

Sometimes two specialists genuinely need the same tool. Example: both the on-call agent and the test agent need "query user state" — it's the same tool, used in both contexts.

Options:
1. **Both bind to the tool** (duplication is OK; tools are cheap)
2. **One specialist owns it, others call that specialist** (forces nested calls — see chapter 01)

The choice depends on whether the calling pattern is identical between callers. If on-call calls "query user state" the same way the test agent does, just duplicate the binding. If on-call has special handling (e.g., it always wraps in a try-catch for cross-region failures), then it owns the wrapping logic and the test agent calls it as a sub-agent.

---

## Tool design itself: shape matters

Beyond loading, the **shape** of a tool matters for agent ergonomics.

### Tools should be high-level when possible

A tool that takes 20 parameters is hard for the agent to use correctly. A tool that takes 3 parameters and infers the rest is easier.

The principle: **push complexity into the tool, not into the agent.** The tool knows the domain; the agent shouldn't have to.

### Tools should return structured data

Free-text responses force the agent to parse them. Structured responses (typed objects) let the agent reference fields directly.

### Tools should fail loudly

Silent failures are the worst. A tool that returns "" or `{}` on error invites hallucination. A tool that raises an exception with a clear error message lets the agent reason about what went wrong.

### Tools should be idempotent when possible

The agent might retry. Tools that don't tolerate retries (write APIs without idempotency keys) cause data corruption.

---

## MCP and similar protocols

The Model Context Protocol (MCP) is one of several emerging standards for tool exposure. The patterns above apply regardless of protocol.

See [mcp-integration-patterns.md](./mcp-integration-patterns.md) for specific MCP patterns.

---

## Anti-patterns

### Anti-pattern 1: One mega-tool

> "Let's have one tool, `query`, that takes a free-text query and figures out what to do."

Sounds elegant. Fails because:
- The agent has no way to know what `query` can/can't do
- Debugging is impossible (errors come from inside the tool's planner)
- You've just built another agent inside your tool

Better: small tools with explicit contracts.

### Anti-pattern 2: One tool per micro-operation

> "Let's have a tool for each individual DB query."

Sounds principled. Fails because:
- Hundreds of tools, all with subtly-different signatures
- Agent struggles to compose them
- Each tool call has overhead

Better: a few tools per domain, each handling a coherent set of operations.

### Anti-pattern 3: Tools that require deep domain knowledge

> "To use this tool, the agent must understand X, Y, and Z about our system."

Fails because: the agent doesn't have that knowledge. The agent will use the tool wrong.

Better: tools that encapsulate the domain knowledge. The agent passes in business-level intent; the tool figures out the rest.

---

## Generalizable principles

1. **Eager loading is for small toolsets. Lazy loading is for ecosystems.** Choose based on scale.
2. **Tools are an API.** Design them with the same care: clear contracts, structured outputs, loud failures, idempotency.
3. **The agent is your user.** What's hard for the agent to use right is bad UX, just like what's hard for a human to use right.
4. **Tools should encode domain knowledge.** Don't push it onto the agent.
5. **Ownership matters.** Decide explicitly which agent owns which tools; document the mapping.

---

## See also

- [Lazy tool loading at scale](./lazy-tool-loading.md)
- [MCP integration patterns](./mcp-integration-patterns.md)
- [Chapter 01 — Multi-Agent](../01-multi-agent-architecture/) — when tools become specialists
