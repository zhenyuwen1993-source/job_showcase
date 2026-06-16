# Account Pool as Single Source

> The concrete shape of a test account pool that scales to triple-digit accounts across regions, types, and currencies.

---

## The shape

A single Markdown file with structured sections:

```
test_accounts_pool.md
├── Overview         (purpose, scope, exception declaration)
├── By region        (US, EU, JP, ...)
├── By type          (Creator, User, Special)
├── By currency      (for financial flows)
├── Quarantined      (broken, do not use)
└── Refresh log      (when accounts were last verified)
```

The file is committed to the repo (with the documented credential exception). Every test workflow references it.

---

## Why Markdown, not a database

Considered alternatives:
- A database table
- A spreadsheet
- A JSON file
- A YAML file
- A wiki page

Markdown won because:

1. **Greppable** — `grep -i "JP" pool.md` finds JP accounts
2. **Diff-able** — PRs show exactly what changed
3. **Reviewable** — humans can read it; tools can parse it
4. **No infra** — no DB to maintain, no service to run
5. **Versioned** — git history is the audit trail

A database is more "proper" but worse in practice. Friction is the enemy.

---

## The overview section

```markdown
# Test Accounts Pool

## Purpose

Single source of truth for test accounts across all balance/transaction workflows.

## Credential exception

This file contains session tokens for test accounts. This is a documented exception
to the no-credentials-in-repo rule, scoped to:
- Test environment accounts only
- No production credentials
- No real-user accounts
- Rotation: when accounts are refreshed (typically quarterly)

## Total: ~144 accounts across 13 regions

| Region | Count | Currency | Notes |
|---|---|---|---|
| US | 9 | USD | ... |
| ...

## How to use

1. Find an account matching your needs (region + type + currency + status)
2. Use the session token (already authenticated)
3. After test, if you mutated state, mark in Refresh log
```

---

## The per-region section

```markdown
## US accounts

### Active

| UID | Type | Session | Status | Properties | Last verified |
|---|---|---|---|---|---|
| us-acct-001 | Creator | <session-token> | Active | Has earnings, has payouts | 2026-04-30 |
| us-acct-002 | Creator | <session-token> | Active | Pristine balance | 2026-04-30 |
| us-acct-003 | User | <session-token> | Active | Has used vouchers | 2026-04-28 |
| ...

### Quarantined

| UID | Reason | Quarantined date | Recovery plan |
|---|---|---|---|
| us-acct-099 | Session expired, refresh failed | 2026-04-15 | Reprovision needed |
```

The format is per-row, with consistent columns. This is parseable by tools and readable by humans.

---

## Properties matter more than counts

A pool of 200 undifferentiated accounts is barely better than 20 undifferentiated accounts. What makes a pool useful is **property coverage**.

For my domain, the properties that mattered:

| Property | Why I track it |
|---|---|
| Has earnings | Required for payout tests |
| Has payouts | Required for payout history tests |
| Pristine balance | Required for refund-flow tests |
| Tax-form enrolled | Required for tax-form flows |
| Has vouchers (used/unused) | Required for voucher redemption tests |
| Multi-region capable | Required for cross-region flows |
| KYC verified | Required for compliance flows |
| KYC pending | Required for compliance edge cases |

For each test you write, you should be able to query the pool and find candidates. If no candidate exists, the pool is undersized for the test surface.

---

## The refresh log

```markdown
## Refresh log

| Date | Who | What | Result |
|---|---|---|---|
| 2026-04-30 | <author> | Weekly sweep | 138 active, 6 quarantined |
| 2026-04-15 | <author> | Provisioned 5 new EU accounts | All active |
| 2026-03-20 | <author> | Refreshed sessions for all US | 9/9 succeeded |
```

This log captures the operational state of the pool. When something starts failing, the log is the first thing to check ("did we just refresh? Did refresh fail?").

---

## Scaling considerations

At ~150 accounts, the Markdown file is ~500 lines. Readable.

At ~500 accounts, it would be ~2000 lines — getting unwieldy. At that point, split:

```
pool/
├── README.md            (overview, conventions)
├── pool-us.md
├── pool-eu.md
├── pool-jp.md
├── pool-others.md
└── quarantine.md
```

But until then, one file is fine. Premature splitting is just as bad as no splitting.

---

## Tooling around the pool

A few small scripts make the pool more useful:

1. **`find-account <criteria>`** — query the pool, return matching UIDs
2. **`verify-account <uid>`** — call a known-cheap endpoint, confirm auth works
3. **`refresh-sessions`** — re-authenticate all accounts, update tokens
4. **`pool-stats`** — print summary (active count by region, etc.)

These are 50-100 line scripts each. Build them as you need them.

---

## What I would do differently

If I were building from scratch:

1. **Property tagging from day 1** — I started with just region/type, added properties later. Wish I'd done it from the start.
2. **Automated weekly verification** — instead of manual sweeps, a cron that updates the "Last verified" column.
3. **Quarantine with auto-recovery** — when an account auth fails, automatically attempt refresh, only quarantine if refresh also fails.

These would have saved hours over the year.

---

## Generalizable principle

**A list of identifiers is data. A list with structured properties is infrastructure.**

The difference shows up immediately in usability:

- "Use account X" → which X? for what?
- "Find an EU creator with pristine balance" → query, get result, done

The second is what makes a test pool useful. The first is what makes it a graveyard.

Build the structured pool. The discipline pays back within a month.
