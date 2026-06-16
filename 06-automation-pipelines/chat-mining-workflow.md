# Chat-Mining Workflow

> Workflow for harvesting structured knowledge from years of unstructured team chat history.

---

## The problem

Team chat is the largest under-utilized knowledge repository in most organizations:

- Engineers ask questions and get answers from teammates
- Incidents are debugged in real time
- Decisions are made and not always captured in docs
- People who've moved on left a trail of context

This is hundreds of thousands of messages of institutional knowledge. Reading it manually is impossible. Searching it ad-hoc finds individual messages but misses patterns.

A pipeline can extract the patterns.

---

## What we're mining for

The high-value outputs from chat mining:

1. **Frequently-asked questions** (so the agent can answer them without delegating)
2. **Recurring incidents** (so we can document root causes)
3. **Tribal knowledge** (the "ah, you have to do X first" replies)
4. **Decision history** (why was system Y built this way)
5. **Service ownership / contacts** (who owns what)

Each of these becomes a knowledge-base entry or a memory entry.

---

## The pipeline

```
Stage 1: Select chat groups (which channels are relevant?)
   │
   ▼
Stage 2: Pull messages (time range, with pagination)
   │
   ▼
Stage 3: Cluster (group related conversation threads)
   │
   ▼
Stage 4: Extract (LLM pass: what's the question/decision/incident in each cluster?)
   │
   ▼
Stage 5: Categorize (which output bucket does this belong to?)
   │
   ▼
Stage 6: Dedupe (multiple instances of the same question)
   │
   ▼
Stage 7: Write to KB (each surviving item becomes a doc or memory)
```

---

## Stage 1: channel selection

Not all channels are worth mining. The signal-to-noise ratio varies wildly.

| Channel type | Signal | Worth mining? |
|---|---|---|
| On-call / oncall | Very high — every message is a real problem | Yes |
| Domain Q&A | High — questions and answers | Yes |
| Team general | Low — mostly social | No |
| Project-specific | Medium — depends on activity | Yes if active |
| Announcements | Very low — broadcast only | No |

Start with on-call channels. Highest signal density.

---

## Stage 2: message pull

```
For each channel:
  cursor = start_time
  while True:
    messages = pull_chat(channel, cursor, page_size=50)
    save_to_disk(channel, messages)
    if not messages: break
    cursor = messages[-1].timestamp
```

Notes:
- Page size matters. Some APIs cap at 50. Larger pages may silently truncate.
- Save raw messages locally. Re-pulling is slow and rate-limited.
- Persist message IDs and reply structure (thread relationships matter).

For one of my mining runs: ~595 messages across 3 channels, ~12 hours of conversation, took ~10 minutes to pull.

---

## Stage 3: clustering

A raw chat is a sequence of messages. The useful unit is the **conversation cluster** — a question and its answers, an incident and its discussion.

Clustering heuristics:

1. Group by thread (if the platform supports threading)
2. Group consecutive messages from the same author within a 5-minute window
3. Group messages within an N-minute response window where >1 person is participating

Output: list of conversation clusters, each with start time, participants, message count.

---

## Stage 4: extraction (LLM pass)

For each cluster, an LLM extracts:

```yaml
cluster_id: 047
summary: "User asked why voucher X showed expired status when it should be active"
type: question  # or: incident, decision, knowledge
key_insight: "Voucher expiry uses UTC; user's timezone made it look expired but it wasn't"
resolved: true
resolution: "Voucher was actually valid; user was misreading timezone"
participants: 3
duration_minutes: 15
relevant_for_docs: true
```

The LLM does the heavy lifting here. Without LLM extraction, you'd need to read every cluster manually.

Tips for the prompt:
- Show the LLM 3-5 cluster examples with extracted output
- Ask for structured JSON output
- Set temperature low (this is extraction, not creativity)
- Run in parallel — 100 clusters at a time

---

## Stage 5: categorization

After extraction, bucket each cluster into an output category:

```
FAQ candidates: question + resolved + recurring topic
Incident candidates: incident + resolved
Decision candidates: decision + clear rationale
Service knowledge: tribal knowledge about who owns what
Discard: social, off-topic, unresolved noise
```

Categorization can be rule-based on the extracted JSON. No LLM needed at this stage.

---

## Stage 6: dedupe

A common question gets asked 20 times over a year. After extraction, you have 20 clusters with similar summaries.

Dedupe by:
- Embedding the summary, clustering by similarity
- Keep the cluster with the most thorough resolution
- Note how many duplicates existed (frequency = importance)

A question asked 20 times deserves a prominent FAQ entry. A question asked once might not need one at all.

---

## Stage 7: write to KB

For each surviving cluster, generate a KB entry:

**FAQ format:**
```markdown
## Q: Why does my voucher show expired when it should be active?

**A:** Voucher expiry uses UTC. Convert your local time to UTC to verify. Check field `expiry_at_utc` directly in DB to confirm.

**Frequency:** Asked 12 times in the past year.

**Related:** [Voucher status codes](../voucher-status-codes.md)
```

**Incident format:**
```markdown
## Incident: Service X intermittent 503s, root cause

**Symptom:** ...
**Root cause:** ...
**Resolution:** ...
**Prevention:** Added monitoring for ... See PR #...
```

---

## Cost and yield

For my last mining run:

| Metric | Value |
|---|---|
| Channels mined | 3 |
| Raw messages | ~595 |
| Conversation clusters | ~80 |
| Extraction LLM cost | small (single-digit dollars) |
| Time end-to-end | 2 hours |
| KB entries created | 14 (after dedupe) |

The 14 entries answered questions that previously required pinging a human. The agent now answers them directly from the KB.

Payback: about one week of avoided pings.

---

## What chat mining is bad at

- **Decision archaeology** (chats don't capture *why* decisions were made unless it was discussed)
- **Code-level facts** (those belong in code/PRs, not chat)
- **Currently-active debates** (you'll capture a snapshot, not the conclusion)
- **External knowledge** (chat reflects your team's view, not industry truth)

Use chat mining for what chat is uniquely good at: capturing **what real users asked**, **what really broke**, and **what people actually do**.

---

## Privacy and ethics

Chat mining captures human conversation. Treat it carefully:

1. **Don't mine without team consent**. Even internal chat has expectations of context.
2. **Anonymize aggressively**. KB entries shouldn't quote people by name unless the quote is professional and the person is okay with it.
3. **Don't surface awkward moments**. Heated disagreements have no place in the KB.
4. **Audit what you publish**. Have a human review the final KB entries before they go live.

The pipeline can do extraction; humans should curate the final output.

---

## Generalizable principle

**Unstructured human conversation contains more institutional knowledge than your docs do.**

The trick is extraction. LLMs make this feasible at scale for the first time. The yield is real — provided you handle people-data with care and keep humans in the loop for final review.
