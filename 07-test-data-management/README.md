# 07 — Test Data Management

> Test data is infrastructure. Treat it like infrastructure, not like a side-effect.

---

## The problem

Most teams treat test data as scratch:
- Test accounts live in spreadsheets, individual machines, or someone's head
- "Use account X" gets passed around in chat
- When accounts break or get cleaned, nobody knows which ones still work
- Onboarding a new engineer means re-discovering the test data landscape

The pattern is the same as bad code management: ad-hoc, unowned, undiscoverable. The fix is the same: **treat test data as a first-class asset with structure and ownership**.

---

## The unified test pool

The core pattern: **one structured file that holds every test account, with every property needed to use them**.

```
test_accounts_pool.md:

| UID | Region | Type | Currency | Status | Notes |
|---|---|---|---|---|---|
| acct-001 | US | Creator | USD | Active | Has earnings |
| acct-002 | DE | User | EUR | Active | Pristine balance |
| acct-003 | JP | Creator | JPY | Active | Tax-form enrolled |
| ...
```

Every test workflow starts by reading this file. No "where's that account again" lookups.

See [account-pool-as-single-source.md](./account-pool-as-single-source.md) for the structure.

---

## Why a single source matters

Without it:

- Account X has been "the test account" for two years; nobody remembers what's special about it
- Account Y was used for a one-off test; now it's permanently broken
- Account Z is the only one with property P; if it breaks, the whole flow blocks

With a single source:

- Every account has documented properties
- When one breaks, you find a substitute by querying properties
- When you need a new account, you check the pool before creating
- When you onboard someone, you point them at the file

---

## What properties to track

The properties depend on the domain, but the universal ones:

| Property | Why it matters |
|---|---|
| UID | The lookup key |
| Region/locale | Determines which APIs/IDCs apply |
| Account type | Different types have different features available |
| Currency | For financial flows |
| Test/prod environment | Don't mix |
| Status | Active / suspended / banned / unknown |
| Last verified | Accounts decay; track when you last confirmed it works |
| Owner | Who's responsible for re-provisioning if broken |
| Special properties | "Has unredeemed vouchers", "Tax-form enrolled", etc. |

Lacking these properties, the pool is just a list of UIDs — barely better than a chat scroll-back.

---

## The credential exception

A core rule: **never commit credentials to a repo**.

A core exception: **test account credentials may be committed if they are explicitly scoped, documented as exception, and limited to test environments**.

The reasoning:
- Test accounts are valueless if you can't authenticate as them
- Storing credentials externally (vault) for every test op adds friction
- Test environments are designed to tolerate credential exposure (they're test environments)

The exception is bounded: production credentials never. Real-user data accounts never. Only purpose-built test accounts, only for test environments.

Document the exception explicitly in the pool file so it's clear this is a designed deviation, not an oversight.

---

## Account lifecycle

Test accounts go through stages:

```
Provisioned
   │
   ▼
Active (in use, verified working)
   │
   ▼
Degraded (something has gone wrong; investigating)
   │
   ▼
Quarantined (broken; do not use; pending fix)
   │
   ▼
Retired (cannot be recovered; remove from pool)
```

The pool should track lifecycle state. When you go to use an account, the state tells you whether to.

---

## When test data lies

The most insidious failure mode: an account that *looks* fine but has subtle history.

Example: an account that was used for a refund test 6 months ago. It's "active" but its transaction history is non-pristine. A test that assumes pristine history fails in mysterious ways.

Mitigation:
- **Per-test verification**: before relying on a precondition, verify it
- **Reserve "pristine" accounts** for tests that need them
- **Tag accounts with usage history** ("used for refund test 2026-01-15")

The pool should support these tags. Without them, you're flying blind.

---

## Sharing test data across teams

When multiple teams share a test data pool, conflicts emerge:

- Team A's test mutates an account
- Team B's test assumes the account is unchanged
- Tests start flaking depending on order of execution

Approaches:

1. **Per-team account allocation** — each team owns its slice; no overlap
2. **Locking** — tests acquire a lock on an account, release after
3. **Snapshot+restore** — test takes a snapshot, mutates, restores at end

Per-team allocation is simplest and usually right. Locking and snapshot+restore are for the cases where account scarcity makes sharing necessary.

---

## Refresh and replenishment

Accounts degrade over time. Sessions expire. Accounts get banned by spam systems. Test environments get wiped.

Need a refresh process:

```
Weekly:
  - Run a sweep: for each account, verify it can authenticate
  - Mark broken accounts as Quarantined
  - If active count < threshold, provision new accounts

Monthly:
  - Audit Quarantined accounts: can they be fixed? Else retire
  - Audit pool size: still enough?
```

Without refresh, the pool slowly bleeds out. With it, the pool is self-healing.

---

## Generalizable principles

1. **Test data is infrastructure.** Track it, own it, maintain it.
2. **One source of truth.** Multiple lists become inconsistent immediately.
3. **Track properties, not just identifiers.** A list of UIDs is barely useful.
4. **Lifecycle matters.** Accounts decay; treat them as having state.
5. **Refresh on a schedule.** Pools that don't refresh become useless.
6. **Document the credential exception explicitly.** If you commit secrets, say why and bound the scope.

---

## See also

- [Account pool as single source](./account-pool-as-single-source.md)
- [Chapter 05 — Feedback Loop](../05-feedback-loop-in-context-rl/) — the credential exception is itself an example of structured rule + exception
