# Outcomes (Anonymized)

> What the system actually delivered. Numbers are real magnitudes; specifics are softened.

---

## Headline outcomes

After ~12 months of building this agent system:

| Outcome | Before | After |
|---|---|---|
| On-call triage time per ticket | 15-30 min | 2-5 min |
| End-to-end test pipeline per template | 1-2 days | ~3 hours |
| Knowledge base coverage | ~30% of services documented | ~95% |
| Test account discoverability | Tribal knowledge | Single queryable pool |
| Time to onboard a new on-call engineer | 2-3 weeks | 3-5 days |

These are real magnitudes I observed on real workflows. Exact specifics are softened to remove identifying signal.

---

## Throughput multipliers

The biggest single win was on the test pipeline:

```
Before: engineer drives manually
  - Find accounts: 2 hours
  - Run reads: 4 hours
  - UI validation: 6 hours
  - Translation check: 1 hour
  - Format report: 2 hours
  Total: ~15 hours (typically split across 2 days)

After: pipeline runs autonomously
  - Engineer triggers, walks away
  - Returns to a formatted report in ~3 hours
  - Reviews failures (if any)
  Total active engineer time: ~30 minutes
```

That's a ~30x reduction in active engineer time per run. The pipeline runs weekly.

Yearly impact: ~700 hours of engineer time reclaimed for one workflow.

---

## Reduction in repeat-question ping volume

A measurable side effect of building the KB and FAQ:

- Recurring questions to me on chat: down ~70% since the on-call bot started answering directly
- Repeat questions to the on-call rotation: down ~50% (FAQ entries handle the easy ones)

Less concretely, but observably:
- New team members reach the "I can help on-call" threshold faster
- Questions to senior engineers are higher-quality (the easy ones got self-answered)

---

## Failure modes and limitations

I want to be honest about what didn't work:

### What worked less well

1. **Cross-region orchestration**: agents struggled when a workflow legitimately spanned regions with different schemas. Required manual fallback in ~20% of cross-region cases.
2. **Truly novel debugging**: for a brand-new failure mode never seen before, the agent's KB had nothing useful. Agents are great at recurring problems, weak at novel ones.
3. **High-stakes write operations**: I never gave agents write capability beyond the most trivial actions. The blast-radius math doesn't favor it for the workloads I run.

### Where I shipped slower than I expected

1. **Multi-agent coordination**: getting specialists to compose cleanly took 3 months longer than I planned. Most of the issues were ergonomic, not technical.
2. **UI automation reliability**: even after months of investment, ~5% of UI test runs fail for non-product reasons (device, network, mobile OS quirks). Acceptable but not great.
3. **Knowledge base maintenance**: writing the KB once is easy. Keeping it current took ongoing discipline I didn't fully solve.

---

## What surprised me

Things I didn't expect when I started:

1. **Memory is more valuable than tools**. A new tool helps the agent do one more thing. A memory entry teaches the agent something for life. Memory has compounding returns; tools don't.

2. **Context engineering > prompt engineering**. I spent the first month tuning prompts. The next 11 months mostly focused on what to *include* in context (lazy loading, summarization, KB structure). The context decisions had 10x more impact than the prompt decisions.

3. **The KB is the agent**. The agent's quality is dominated by what knowledge it can recall, not by raw model capability. A weak model with a great KB beats a strong model with no KB on domain tasks.

4. **Multi-agent helped less than I expected**. Single-agent with good context engineering handled 80% of cases. Multi-agent was the right call for some specialized flows but added meaningful complexity. Don't reach for multi-agent until single-agent is provably insufficient.

5. **Pipelines > chat for value capture**. The chat-based interactions felt like the "main product" but the pipelines were where most of the engineer-hour savings came from. Chat is the interface; pipelines are the engine.

---

## Honest comparison to alternatives

If you're considering "should I do this or use framework X":

| Framework | When it's right | When this approach is right |
|---|---|---|
| LangGraph | You need formal state machine control over agents | You want to start fast with less ceremony |
| Dify | You need a UI for non-engineers to author flows | You're an engineer and prefer code |
| AutoGPT | You want maximum autonomy, willing to babysit | You want bounded autonomy with checkpoints |
| RAG-only | Pure knowledge retrieval, no actions | You need to take actions, not just retrieve |
| Direct API to Claude / GPT | Simple, infrequent use | You're building a system with repeated use |

My approach (Claude Code + skills + KB + pipelines) is roughly:
- Lower ceiling on absolute capability than a heavily-engineered LangGraph system
- Higher floor on operational reality (it works, day to day, without constant care)
- Much faster to evolve (markdown skills > python flow nodes for iteration speed)

For most teams, the floor matters more than the ceiling. Choose accordingly.

---

## Time investment

A rough breakdown of where my time went over the year:

| Activity | % of time |
|---|---|
| Building/maintaining skills | 25% |
| Building/maintaining KB | 20% |
| Building/maintaining pipelines | 25% |
| Memory + context engineering | 10% |
| Tool integration (MCP, CLI wrapping) | 15% |
| Pure prompt engineering | 5% |

The "fun" part (prompts) was 5%. The unglamorous infrastructure was 95%. That ratio matches my experience.

---

## The compound effect

Each component (skill, KB entry, memory, pipeline) has a small marginal value when added. The compound value comes from interactions:

- The skill loads relevant memory automatically
- The memory cites the KB
- The KB references the pipeline
- The pipeline writes to the KB

By month 12, the system had ~200 skills, ~150 KB docs, ~50 memory entries, and ~10 pipelines. None of them in isolation was special. Together, they made the agent operationally indispensable.

---

## What's next

If I were starting today (vs 12 months ago), I'd focus on:

1. **Better evaluation harness**. I don't have a great way to know when the system regresses. Adding eval is the highest-leverage missing piece.
2. **Tighter feedback loops**. Some of my memory writes don't trigger when they should — needs better recall heuristics.
3. **Push more into pipelines**. There's more workflow value left to extract from automation than from better chat.

---

## Generalizable takeaways

If you take three things from this portfolio:

1. **Treat your agent system as infrastructure**, not a toy. The discipline pays off.
2. **Invest in context (KB, memory, tools) before prompts.** The leverage is much higher.
3. **Pipelines deliver more value than chat.** Build chat as the interface but ship pipelines as the engine.

The system I built isn't novel. It's just the unglamorous infrastructure work done carefully over a year. Most teams can do the same. Most teams don't, because the work is unglamorous.

That gap is the opportunity.
