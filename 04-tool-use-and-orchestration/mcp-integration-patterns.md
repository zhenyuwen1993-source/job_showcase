# MCP Integration Patterns

> Patterns for exposing existing systems as MCP (or similar protocol) tools.

---

## What is MCP

The Model Context Protocol (MCP) is one of several standards for agents to discover and call tools provided by external servers. Conceptually similar to OpenAPI + RPC, but designed for agent consumption.

The patterns below are about **integrating existing systems** via MCP — turning your internal CLIs, databases, and services into agent-callable tools.

---

## Pattern 1: CLI wrapping

Most internal teams have CLIs for their domain (deploy, query, monitor). The fastest way to make these agent-accessible is to wrap them in MCP tools.

```
MCP server exposes:
  - tool: deploy_service
  - tool: query_metrics
  - tool: rollback_deployment

Each tool internally shells out to:
  $ internal-cli deploy ...
  $ internal-cli metrics ...
```

### Benefits

- Reuses battle-tested CLIs
- No duplication of business logic
- Updates to the CLI flow through to the tool automatically

### Pitfalls

- CLI output is usually free-text, not structured. Tools need to parse and re-structure.
- Error handling: shell exit codes and stderr need to be translated to structured errors.
- Auth: the CLI usually has credentials in env vars; the MCP server must handle this.

---

## Pattern 2: Database query as tool

Exposing read-only DB access as a tool is powerful but dangerous.

### Safe shape

```
Tool: query_database
Parameters:
  - db_name: enum (allowed databases only)
  - query: string (DQL only — SELECT, SHOW, EXPLAIN)
  - region: enum
Returns:
  - rows: array of objects
```

### Safety requirements

- **Whitelist databases**: never allow arbitrary DB names
- **Whitelist statement types**: SELECT/SHOW/EXPLAIN only, no DDL/DML
- **Timeout**: prevent runaway queries
- **Row limit**: prevent OOM on huge result sets
- **Audit log**: every query is logged for review

Without these, an agent can accidentally cause severe damage. With them, agents become very capable at debugging.

---

## Pattern 3: Read-then-write split

Many tools have a read variant and a write variant. The agent should have easy access to reads and restricted access to writes.

### Pattern

```
Read tools: always available
  - query_user_state
  - get_account_info
  - list_recent_transactions

Write tools: behind explicit confirmation
  - modify_user_state
  - issue_refund
  - update_account_status

The runtime intercepts write tool calls and requires:
  1. Explicit user confirmation (or
  2. Pre-authorized scope ("for the next 5 turns, write ops are allowed")
```

This lets agents be powerful (full read access) without being dangerous (writes need approval).

---

## Pattern 4: Composite tools

Some workflows naturally combine multiple operations. Instead of forcing the agent to chain three tools, expose a composite tool:

```
Bad: agent calls A, then B, then C (3 round-trips, error-prone composition)

Good: one tool `do_workflow_X` that internally does A → B → C with proper error handling
```

When to use:
- The composition is common enough to justify a dedicated tool
- The intermediate results don't need to be visible to the agent
- Error handling between steps is non-trivial

When to NOT use:
- The composition is rare or domain-specific (better to let the agent compose)
- The agent needs to see intermediate results (forces it to call individually)

---

## Pattern 5: Pagination and large results

Tools often return large result sets. Handle this explicitly:

```
Tool: list_records
Returns:
  - records: array (capped at 100)
  - has_more: bool
  - next_cursor: string or null
```

The agent reads up to the cap, decides if it needs more, and calls again with the cursor.

### Why this matters

A tool that returns 10000 records in one call:
- Bloats the agent's context (10000 records = many thousands of tokens)
- Hides the structural fact that there are many records
- Forces the agent to process all of them when often it only needs the first few

Capping at 100 (or whatever's right for your domain) and forcing explicit pagination keeps the agent honest about whether it needs more.

---

## Pattern 6: Auth handling at the MCP server

Authentication is the most subtle part of MCP integration.

### Options

1. **MCP server holds credentials**, agents call without auth (server uses its own service credentials).
2. **Each tool call carries user credentials** (the human user's, passed through the agent).
3. **Hybrid**: read ops use service credentials; write ops require user credentials.

Each has trade-offs. The right choice depends on whether actions should be attributed to the human or to a service identity.

### Auditing

Regardless of which option you pick, **log every tool call with the originating identity**. When something goes wrong, you need to know who (or what) made the call.

---

## A typical MCP integration

Here's the shape of a typical MCP integration for an existing system:

```
Existing system: internal-monitoring-cli
  - has 50+ subcommands
  - heavily used by engineers manually

Step 1: Identify the 10-15 most-used subcommands
Step 2: Build an MCP server that wraps each as a tool
Step 3: Add structured output (parse the CLI's text output into JSON)
Step 4: Add safety (timeouts, rate limits, audit logs)
Step 5: Document each tool's catalog entry
Step 6: Test with the agent
```

For my own integrations, this typically takes a week per system. The leverage is huge — once integrated, agents can use the system without any further work.

---

## When MCP is NOT the right choice

MCP works well for:
- Read APIs
- Well-defined operations
- Stable interfaces

MCP works poorly for:
- Operations that require deep human judgment (the agent will make bad calls)
- Interfaces that change frequently (the MCP wrapping breaks)
- Operations with high blast radius (one wrong agent call = serious incident)

For those, keep humans in the loop. The agent can advise, but humans execute.

---

## Generalizable principle

**Wrap existing systems instead of rebuilding.**

When integrating a new domain, your first instinct should be: what tools already exist (CLIs, APIs, scripts) that I can wrap? Wrapping is fast, low-risk, and inherits all the testing the existing tools have.

Building agent-native tools from scratch is slow, error-prone, and creates two sources of truth (the original and the wrapper). Avoid when possible.

The exception is when the existing interface is fundamentally agent-hostile (free text only, no error handling, weird auth). In that case, wrap and improve. But start by wrapping.
