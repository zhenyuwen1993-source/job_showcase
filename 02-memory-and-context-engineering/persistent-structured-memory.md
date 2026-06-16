# Persistent Structured Memory

> The schema, the file format, and the conventions.

---

## File format

Every memory file is a single markdown file with YAML frontmatter:

```markdown
---
name: <short identifier>
description: <one-line summary, used in the index>
type: user | feedback | project | reference
---

<body — the actual memory content, formatted for the agent to read>
```

### Why markdown with frontmatter

- **Human-readable**: anyone can read it without tooling.
- **Git-friendly**: diffs are clean.
- **Frontmatter is parseable**: scripts can extract metadata without parsing the body.
- **Editable from any tool**: vim, VSCode, the agent itself.

### Why not JSON / YAML files?

JSON discourages free-form prose. Most memory entries are 2-10 sentences of explanation, sometimes with code examples or tables. JSON makes that awkward.

### Why not vector embeddings?

For 30-300 memory entries, an index is faster and more transparent than embeddings. The agent reads the index, decides what's relevant, loads the full file. No embedding model, no vector DB, no embedding drift.

When you cross ~500 entries, embeddings start to make sense. Until then, they're overhead.

---

## Type taxonomy

### Type 1: `user`

**What it captures**: stable facts about the user's role, preferences, workflows.

**Update frequency**: rare — months to years.

**Example body**:

```markdown
- User is a QA engineer working on fintech wallet domain.
- Communicates in Chinese; expects code/PR/commit messages in repo language (usually English).
- Default region for work: international (not domestic).
- Prefers verification before action; explicit confirmation before risky operations.
```

**When to write**: user tells you something about themselves, or you observe a strong consistent preference over multiple sessions.

**When NOT to write**: short-lived preferences ("for today's work, use X") — those are task context, not user memory.

---

### Type 2: `feedback`

**What it captures**: behavior rules. "Don't do X, do Y. Here's why."

**Update frequency**: a few per month, sometimes spike after incidents.

**Body structure** (this is opinionated):

```markdown
<the rule itself, one or two sentences>

**Why:** <the reason, ideally with a referenced incident or strong preference>

**How to apply:** <when/where this guidance kicks in; edge cases to watch for>
```

The `Why` is critical. Without it, future agents can't reason about edge cases — they only know the rule, not the principle. The rule will eventually conflict with another rule, and without the principle, you can't resolve the conflict.

**Example body**:

```markdown
Never commit secrets to any git repo. This includes API keys, session tokens, AK/SK pairs, app secrets, OAuth tokens.

**Why:** Multiple security scanner alerts triggered by accidental commits. Each remediation requires history rewrite + secret rotation + audit followup, all of which are expensive. The cost of one mistake is much higher than the cost of always checking.

**How to apply:**
- Before every `git commit` or `git push`, scan staged content for known secret patterns
- Common patterns: app_secret prefix, AKIA/AKLT keys, JWT-shaped strings, Slack/GitHub tokens
- If a backup file (.bak, .backup, .orig) appears in git status, do not stage it
- Exception: test-only credentials in designated test-account files are OK (these are non-production)
```

**When to write**: the user corrects your behavior in a way that should persist across all future sessions. ALSO: when the user confirms a non-obvious approach worked, write that too (otherwise you only remember corrections, never confirmations, and drift cautious).

**When NOT to write**: tactical fixes to one-off issues that won't recur.

---

### Type 3: `project`

**What it captures**: ongoing work, decisions, in-flight changes.

**Update frequency**: weekly, sometimes daily.

**Body structure**:

```markdown
<the fact or decision>

**Why:** <the motivation — often a constraint, deadline, or stakeholder ask>

**How to apply:** <how this shapes the agent's recommendations>
```

**Example body**:

```markdown
The team is migrating the legacy authentication middleware to a new compliance-driven implementation. Target completion: end of next quarter.

**Why:** Legal requirement around session token storage in the legacy middleware. Compliance audit found the old implementation doesn't meet new requirements.

**How to apply:**
- When reviewing code that touches authentication, flag changes that would conflict with the new implementation
- Scope decisions in this area should favor the compliance requirements over ergonomic shortcuts
- The new middleware uses pattern X; old middleware uses pattern Y — prefer X for new code
```

**When to write**: a meeting/decision/conversation produces a project fact that the agent should know in subsequent sessions.

**When NOT to write**: routine operational facts that any team member would know.

---

### Type 4: `reference`

**What it captures**: pointers to external systems, APIs, tools, file locations.

**Update frequency**: months — until the external system changes.

**Body example**:

```markdown
Test account pool lives at `<repo>/skills/test-accounts/pool.md` (relative to the project root).

Contains: account UID + region + scenario tags + credentials (test-only, OK to commit per separate policy memory).

**When to use**: any time you need a test account for a scenario you don't have credentials for already. Don't ask the user; check the pool first.

**Format**: markdown tables, one section per region, with whatever per-account fields are useful for that domain (identifier, region tag, scenario tags, etc.).
```

**When to write**: you learn a stable pointer to a resource that future sessions will need.

**When NOT to write**: documentation that already lives in the codebase — don't duplicate. Just point to it.

---

## Naming convention

Files are named `<type>_<topic>.md`. Examples:

```
user_role.md
user_locale.md
feedback_no_credentials_in_repo.md
feedback_verify_before_acting_on_old_memory.md
project_current_sprint.md
project_active_board.md
reference_account_pool_location.md
reference_api_call_recipes.md
```

The type prefix is for visual grouping when listing the directory. It's not strictly required (the frontmatter has `type`), but it makes `ls memory/` more useful.

---

## The index update flow

Every time you add a new memory entry, you must:

1. Create the file (with frontmatter).
2. Add a one-line pointer to `INDEX.md`.

Failure mode I've seen: agent creates the memory file but forgets to update the index. Now the memory exists but is never loaded. It's effectively dead.

Mitigation:
- Make this a checklist item in the "write memory" prompt.
- Periodically (monthly) diff `ls memory/*.md` against `grep '\\[' INDEX.md` to catch orphans.

---

## Cross-references between memory entries

Memory entries can reference each other:

```markdown
This rule supersedes the older guidance in [feedback_old_approach.md](feedback_old_approach.md).

See also [reference_api_call_recipes.md](reference_api_call_recipes.md) for the correct calling pattern.
```

This creates a small graph of related memories. The agent can navigate it during reasoning.

Tip: when superseding old memory, **mark the old one deprecated** rather than deleting. Keep a record of "what we used to think". Future you will thank present you.

---

## Memory hygiene at scale

At 30 memory entries: trivial, manage by hand.

At 100 entries: start grouping by topic. Use subdirectories or naming conventions.

At 300 entries: you're approaching the limit of "agent reads index, decides". Consider adding retrieval.

At 1000 entries: you definitely need retrieval (embeddings, BM25, or a hybrid). At this scale, the index itself is too large to load eagerly.

I'm at 34 entries. Plain markdown + INDEX still works. I'll change my approach when it stops working, not before.

---

## A practical maintenance ritual

Once a month I do this:

1. List all `project_` entries. Mark any that are about features now shipped as `[archived]` in the index.
2. Re-read every `feedback_` entry. Check if the rule still applies. (Rare to change, but check.)
3. Spot-check `reference_` entries for broken pointers. (URLs change.)
4. Read the index top-to-bottom. Does it tell a coherent story of "what this agent knows"? If not, clean up.

Takes 30 minutes. Saves countless hours of acting on stale info.

---

## Why this matters more than people think

Persistent structured memory is the difference between:

- "An agent that I have to re-teach every session" — frustrating, expensive, error-prone
- "An agent that learns from every interaction and never repeats a mistake" — actually useful

The second one isn't a more powerful model. It's the same model with **discipline around what it remembers**.

I've watched smart engineers build agents with frontier models and skip the memory work. Those agents plateau at "impressive demo" and never become "actually trusted in production".

Conversely, I've built agents with cheaper models that have rich, well-maintained memory, and they become trusted faster than the frontier-model agents. The difference is the user can see that the agent remembers and applies prior corrections.

**Memory is the trust mechanism.** Without it, every interaction is fresh; the user can never relax. With it, the agent earns more autonomy over time.

This is the most under-engineered part of most agent systems I've seen. Fix this first.
