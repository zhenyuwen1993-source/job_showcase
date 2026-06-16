# Three-Tier Doc Structure

> Technical / Business / Testing. Three layers, three audiences, three update cadences. Mixing them is the source of most KB rot.

---

## The split

```
knowledge/<domain>/
├── INDEX.md
├── technical/
│   ├── INDEX.md
│   ├── architecture-overview.md
│   ├── service/                     ← one file per owned service
│   │   ├── service-a.md
│   │   └── service-b.md
│   ├── downstream/                  ← external services we call
│   │   ├── INDEX.md
│   │   ├── service-x.md             ← per-service integration view
│   │   └── eventbus-topics.md       ← cross-cutting infra
│   └── deployment.md
├── business/
│   ├── INDEX.md
│   ├── requirements.md              ← PRD references
│   ├── scenario-matrix.md           ← business rules
│   └── upstream/                    ← business data sources
│       └── INDEX.md
└── testing/
    ├── INDEX.md
    ├── case-design-config.md
    └── recipes/                     ← repeatable test workflows
        └── investigation-recipe.md
```

---

## Why three tiers, not one

### The audience problem

A single "documentation" directory tries to serve everyone. It fails everyone.

| Audience | Wants |
|---|---|
| Engineers | Function-level detail, code references, "how does X actually work" |
| PM / Cross-team | Business rules, "what does this product do", scenario coverage |
| QA / On-call | Repeatable recipes, test scenarios, troubleshooting steps |

These overlap maybe 20%. The other 80% is noise to each audience.

Split them, and each audience reads only what they need. Time-to-find-answer drops by 5x.

### The update-cadence problem

Each tier changes on a different clock:

- **Technical** changes on every refactor (weekly to monthly)
- **Business** changes on every PRD update (monthly to quarterly)
- **Testing** changes when scenarios evolve (weekly during dev, less after)

If you mix them, every update is a context switch. Split them, and each tier's owner can update without coordinating with the others.

---

## Tier 1: Technical

### What goes here

- Per-service architecture
- API surface (RPC/HTTP method inventory)
- Dependencies (upstream + downstream)
- Storage layout (DB schemas, cache patterns)
- Live metrics (QPS observations, success rates)
- Code-level deep dives for hot paths

### Key sub-structure

I split `technical/` into three:

1. **`service/`** — one file per service you own. The architecture / methods / internals.
2. **`downstream/`** — one file per service you call but don't own. Integration view: what you use, why, fallback plans.
3. **Cross-cutting docs** — `eventbus-topics.md`, `config-namespaces.md`, `storage-layer.md`. These describe horizontal concerns that span all services.

### Why this split matters

When I document a service I own, the focus is "how does this work internally". When I document a service I call, the focus is "what's the contract, what happens if it fails, who do I escalate to."

These are different documents for different purposes. Mixing them produces docs that don't help with either.

---

## Tier 2: Business

### What goes here

- PRD references (links + summary of decisions)
- Scenario matrices (business rules by region / user type / etc.)
- Upstream data flow (where the data we display comes from, business-wise)
- Glossaries / terminology (especially for domains with renaming history)

### What does NOT go here

- API endpoints (those are technical)
- Test recipes (those are testing)
- Code references (those are technical)

The business tier should be readable by a non-engineer who understands the product but not the implementation.

### The naming-history sub-pattern

For domains with product renaming history (every consumer product has this), I include a "naming evolution" section:

```
| Phase | Internal name | User-facing name | Notes |
|---|---|---|---|
| Initial | X | (TBD) | |
| Q1 | X | "Brand A Pay" | |
| Q2 | X | "Brand B Pay" | Renamed for legal reasons |
| Q3+ | X | "Final Name" | Legal-approved, current |
```

This saves future engineers from a week of confusion when they grep the codebase and find three names referring to the same thing.

---

## Tier 3: Testing

### What goes here

- Test scenarios (input → expected output)
- Test data (account pools, fixtures)
- Investigation recipes (when X breaks, run these queries in this order)
- Pipeline definitions (automated test workflows)

### The "recipe" pattern

The most valuable testing docs are **recipes**: step-by-step procedures for repeatable investigations.

Format:

```markdown
# Recipe: Investigate <symptom>

## When to use

<one paragraph: what symptom triggers this recipe>

## Steps

1. Run query X. Look for Y.
2. If Y is true, the cause is Z. Action: A.
3. If Y is false, proceed to step 4.
4. ...

## Common mistakes

- Mistake 1: <description>. Why it happens. How to avoid.
- ...

## Related recipes

- For symptom W, see recipe-w.md
```

These recipes become the on-call manual. When someone is paged at 2am, they don't need to read architecture — they need step-by-step.

---

## Cross-tier linking

Docs link across tiers. A `downstream/voucher-service.md` (technical) might link to `business/voucher-scenarios.md` (for the product rules) and to `testing/voucher-investigation-recipe.md` (for how to debug).

This makes the KB a graph, not a tree. Engineers can navigate from any starting point to any related information.

### Stable paths

Linking only works if paths are stable. Rules I enforce:

- **Never rename a doc** without updating all incoming links. Use grep to find them.
- **Never move a doc** between tiers. If you discover a tier mismatch, fix the doc in place rather than moving it. (Moves break too many things.)
- **Use relative links**, not absolute URLs. Repo moves shouldn't break the KB.

---

## INDEX.md at every level

Every directory has an `INDEX.md`. It lists the files in that directory with one-line descriptions.

```markdown
# Technical / Downstream — Index

| File | Service | Purpose |
|---|---|---|
| [service-a.md](service-a.md) | service-a (high-QPS dependency) | Integration view + fallback |
| [service-b.md](service-b.md) | service-b (low-QPS, owned by team X) | What we call, why |
| ... |
```

The index does two things:
1. Tells humans what's here
2. Tells agents what to load when they search for related context

Without INDEX files, the KB is a directory of files. With them, it's a navigable knowledge graph.

---

## Practical sizes

After a year of running this structure:

| Tier | Approximate size | Files |
|---|---|---|
| Technical | Largest (~60% of total) | One per service + cross-cutting |
| Business | Medium (~25%) | PRDs are short; scenario matrices are long |
| Testing | Smaller (~15%) | But highest read-traffic |

Files: usually 100-400 lines each. Above 500, split. Below 50, consider merging.

---

## Anti-patterns I avoided

### One giant "overview" doc

Tempting to write a single ARCHITECTURE.md that covers everything. Becomes unreadable at 1000+ lines, impossible to keep current, scares newcomers off.

Better: short top-level README that links to per-service / per-area docs. Let depth live in focused files.

### Wikis with no structure

A wiki that's just "create a page when you have a thought" becomes a graveyard. Without the tier structure and INDEX discipline, the KB becomes hopeless within 6 months.

### Docs that describe code instead of pointing to it

If your doc says "function X does Y, Z, and W in that order", you're duplicating what `cat foo.go` would tell you. Worse, when the function changes, the doc lies.

Better: doc says "Function X handles Y. See `foo.go:42` for current implementation. Key invariant: A always precedes B."

The doc captures the *invariant* and *intent*. The code captures the *implementation*. Both are needed; neither duplicates the other.

---

## When to refactor the structure

If you notice any of:

- Files routinely needing edits in multiple tiers for one change
- Engineers struggling to find docs (multiple "where is the X doc?" questions)
- Docs being read more than written (good) but never updated (bad — they're rotting)

…then it's time to revisit. Not every quarter — but every year or so, audit the structure.

In my system, I've kept the same three-tier structure for over a year with no major restructure. I've added sub-directories (like `downstream/` under `technical/` when the count of external services grew), but the top-level split has held.

---

## Why this matters

Documentation that works is rare. Most teams have docs that nobody reads.

The three-tier structure isn't magic — it's just discipline. Each tier serves an audience. Each audience reads only what's theirs. Updates stay scoped.

The hard part isn't designing the structure. The hard part is **enforcing it consistently** over time. Engineers will be tempted to add docs in the wrong tier, mix concerns, skip the INDEX update. The structure only works if reviews catch these and ask for fixes.

Treat the KB like code. PR review applies.
