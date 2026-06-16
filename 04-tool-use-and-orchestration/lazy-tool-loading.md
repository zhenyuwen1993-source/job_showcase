# Lazy Tool Loading

> The mechanism for scaling agent tool counts from dozens to hundreds without context bloat.

---

## The mechanic

A tool's "definition" has two parts:

1. **Catalog entry** — name, one-line description, trigger hints. ~50 tokens.
2. **Full schema** — parameter types, return types, examples. ~500-2000 tokens.

The catalog stays in the agent's context permanently. The full schema is loaded only when the agent decides to use the tool.

```
Agent context (always present):
  - Tool catalog: 200 entries × ~50 tokens = ~10,000 tokens
  
Tool schemas loaded for current turn (typically 1-3):
  - Tool A schema: ~800 tokens
  - Tool B schema: ~1200 tokens
  
Total context: ~12,000 tokens for tools (manageable)

vs. naive eager loading:
  - All 200 schemas: ~200,000 tokens (impossible)
```

---

## The catalog format

Each catalog entry is a single line:

```
toolname: description / triggers keywords domain
```

Example (anonymized):

```
query_user_state: Get a user's account/region/status in one call. Use for on-call triage, debugging, verification. Domain: user-data
update_user_status: Modify user state (write op). Use only for explicit admin actions. Domain: user-data, write
search_logs: Search service logs by service name + keyword + time range. Use for debugging, investigation. Domain: observability
...
```

The agent reads this catalog and identifies relevant tools by description. To use one, it requests the full schema:

```
agent: "Load schema for: query_user_state"
runtime: <returns full schema>
agent: "Call query_user_state with { user_id: ..., include_regions: true }"
```

---

## Search ranking

For very large catalogs (1000+ tools), even reading the catalog is expensive. At that scale, you need search:

```
agent: "Find tools related to: user account state debugging"
runtime: <returns top 5 matching tool names and one-liners>
agent: "Load schema for: query_user_state"
runtime: <returns full schema>
```

The search can be:
- Keyword-based (`grep` over descriptions)
- Embedding-based (vector similarity)
- Hybrid (BM25 + embeddings)

For my system (~200 tools), simple keyword search is sufficient. For larger systems, embeddings make sense.

---

## When to NOT lazy-load

For small toolsets (<30 tools), the catalog + schema-load roundtrip is overhead. Just include all schemas eagerly.

The break-even is around 30-50 tools. Below that, eager loading is simpler and faster. Above that, lazy loading wins.

---

## A practical hybrid

I use a tiered approach:

1. **Core tools** (file ops, basic queries): always loaded, eager.
2. **Domain tools** (specific to current task): lazy-loaded on first use, then cached for the session.
3. **Long-tail tools** (rarely used): catalog-only; load schema on demand.

This gets the best of both worlds. Frequently-used tools have zero overhead. Rarely-used tools don't bloat the prompt.

---

## Trade-offs

| Aspect | Eager loading | Lazy loading |
|---|---|---|
| Prompt size | Large | Small |
| First-use latency | Low (already loaded) | Slightly higher (round-trip for schema) |
| Tool discovery | Direct | Requires search |
| Implementation | Trivial | Requires runtime support |

For 99% of agents, eager is fine. For agents with hundreds of tools, lazy is necessary.

---

## Generalizable principle

**Pay for context only when you use it.**

This principle extends beyond tools:
- Memory: load index eagerly, files lazily (see chapter 02)
- Knowledge base: load chapter summaries, full chapters on demand
- File context: never read a file just-in-case; read when needed

The pattern: **eagerly load the *index*, lazily load the *content*.** This is the only way to scale context to large knowledge.
