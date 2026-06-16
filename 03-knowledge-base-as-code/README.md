# 03 — Knowledge Base as Code

> Your KB needs the same engineering rigor as production code. If it's not in git, indexed, and verified, it's not a KB — it's a graveyard.

---

## The premise

Most "knowledge bases" I've seen in engineering teams are one of three failure modes:

1. **A wiki**, half-edited, half-abandoned, no one knows what's current
2. **A Slack search**, where institutional knowledge dies the day the original author leaves
3. **A directory of Markdown files**, but nobody updates them after the first version

All three fail for the same reason: **the KB is treated as documentation, not as code**.

The work I've done shifts this. The KB I built has:

- **Versioned in git**, alongside the code it documents
- **Reviewed in PRs**, like code
- **Generated/refreshed by scripts**, where possible
- **Cross-linked** between docs, with stable references
- **Verified against live systems** (APM topology, real config, real schemas)
- **Indexed for discoverability** (INDEX.md at each level)

The result: thousands of lines of architecture / operations documentation that **actually gets used**, because it's actually correct.

---

## The three-tier doc structure

Every domain I've documented splits into three tiers:

| Tier | Audience | Update cadence | Source of truth |
|---|---|---|---|
| **Technical** | Engineers building / debugging the system | Monthly | The code, plus live system observations |
| **Business** | PMs, on-call, cross-team | Quarterly | PRDs and decisions |
| **Testing** | QA, automation pipelines, on-call | Weekly | The test environment + scenarios |

See [three-tier-doc-structure.md](./three-tier-doc-structure.md) for the full pattern.

---

## What makes a KB useful (not just present)

I've watched many KBs fail. The failure mode is rarely "no content"; it's "content nobody trusts". Once trust is lost, the KB is dead.

The patterns that build trust:

### 1. **Live-system verification**

Every claim about a service's behavior is backed by *live observation*. If the doc says "service X has 12 downstream dependencies", that number came from a real APM query, not from someone's memory.

See [apm-driven-discovery.md](./apm-driven-discovery.md) for the methodology.

### 2. **Stable cross-references**

Docs reference each other by stable paths. Renaming a file breaks links — and broken links break trust. Discipline around file moves matters.

### 3. **The "last verified" timestamp**

Every doc has a "last reviewed" date. Old reviews aren't shameful — they're useful information ("this hasn't been touched in 6 months; treat with caution").

### 4. **Code-level references where they matter**

For technical docs, point to specific files and functions (`pkg/service/foo.go:42`). Yes, line numbers shift; that's a feature — when they shift, you know the doc needs review.

### 5. **Anti-patterns explicitly documented**

The most valuable docs are not "here's how to do X" but "here's why approach Y looks tempting and fails." Future engineers will reach for Y; the doc saves them the painful path.

---

## What I refuse to put in the KB

A useful KB is defined as much by what you keep out as what you put in.

I refuse to document:

- **One-off bug fixes** — those belong in commit messages
- **Personal opinions** without supporting evidence — "I think X is bad" → either prove it or omit
- **Speculative future plans** — until a decision is made, it's noise
- **Information that's already in the code with clear naming** — duplication rots
- **Information that's better as a tool** — if you can write a script that answers the question, do that instead of documenting it

The rule: **if the doc could be replaced by reading the code or running a script, replace it**.

---

## The cost model

Building and maintaining a real KB has costs. Be honest about them.

| Cost | Magnitude | Mitigation |
|---|---|---|
| Initial documentation work | 2-4 weeks per major domain | Front-loaded, then amortized over years |
| Per-month maintenance | 2-4 hours | Set a monthly calendar reminder |
| Per-significant-change review | 30 min to update docs | Make it part of the PR review checklist |
| Drift between code and docs | Constant low-grade pain | Verify-on-use protocol catches the worst cases |

Total: maybe 5% engineering overhead.

Compare against: hours/weeks per on-call incident where missing/wrong docs cause repeat investigation. Easily a 10x ROI for any system with non-trivial complexity.

---

## What I'd do differently

### 1. Start the KB before the code

I documented existing systems retroactively. This works but is painful — you're reverse-engineering decisions from artifacts.

Next time, I'll write the design doc *first*, then the code. The doc becomes the spec. Drift is minimized because the doc was always the source of truth.

### 2. Build verification into CI

I verify docs manually (monthly review). This is okay at 60 docs but won't scale.

Next time, I'd build CI checks: "do all referenced file paths exist?" "do all linked sections exist?" "do all service names in docs correspond to real services?" These are cheap to write and catch drift immediately.

### 3. Smaller, more linked

My early docs were monolithic (one file per service, 800 lines each). Later docs are smaller (200 lines, linked). Smaller docs are easier to maintain because changes are local.

The shift from monolithic to networked is a one-way ratchet — once you go networked, you don't go back.

---

## Generalizable principles

1. **A KB is code, not prose.** Apply the same disciplines: review, version, link, test.
2. **Verify against the live system, not against memory.** Live observations are the only honest source.
3. **Trust is earned by accuracy, lost by one stale claim.** Verify before publishing; verify on use; mark stale entries.
4. **The KB's value is in what it lets you *not* re-discover.** That's the ROI.
5. **Tools beat docs when both are possible.** A working script that answers "how does this system call X?" is better than a static doc saying so.
6. **Smaller files, more links.** Monolithic docs become un-maintainable; networked docs survive.

---

## See also

- [Three-tier doc structure](./three-tier-doc-structure.md)
- [APM-driven discovery: documenting from live data](./apm-driven-discovery.md)
- [Chapter 02 — Memory](../02-memory-and-context-engineering/) — agent memory is a subset of KB engineering
