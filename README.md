# Agent System Engineering — A Portfolio

> Production patterns and lessons from building multi-agent systems for a high-traffic fintech wallet domain.
> This portfolio documents **architecture, methodology, and accumulated lessons** — not source code.
> The patterns are intentionally generalized so they transfer across domains.

> 🌐 **Web version**: a single-page presentation of this methodology lives in [`docs/`](./docs/) — open `docs/index.html` locally, or enable GitHub Pages (Settings → Pages → Branch: `main`, Folder: `/docs`) to publish it.

---

## What this is

A working set of production agents that handle:
- **Real-time incident response** (replacing minutes-long human triage with near-immediate automated diagnosis)
- **End-to-end test pipelines** (multi-step verification loops, fully automated)
- **Cross-source knowledge mining** (turning hundreds of chat messages and design docs into structured KB)
- **Documentation as a living system** (thousands of lines of architecture KB kept in sync with production)

The work shipped against a domain with this complexity:

| Dimension | Scale |
|---|---|
| Service surface owned | Double-digit internal services, similar count of external integrations |
| Public API surface | Dozens of methods across multiple functional modules |
| Test account pool | Triple-digit accounts across many regions |
| Cross-region complexity | Multiple regulatory regions with different routing rules per service |
| Peak traffic | Hundreds of QPS at entry layer, 100k+ QPS at storage layer for hot paths |

---

## What's in here

| Chapter | Topic | Why it matters |
|---|---|---|
| [01](./01-multi-agent-architecture/) | **Multi-agent architecture** | Supervisor-specialist pattern, when to nest vs route, context isolation |
| [02](./02-memory-and-context-engineering/) | **Memory & context engineering** | Three-tier context, structured persistent memory, age-aware verify-before-use |
| [03](./03-knowledge-base-as-code/) | **Knowledge base as code** | Why your KB needs the same engineering rigor as production code |
| [04](./04-tool-use-and-orchestration/) | **Tool use & orchestration** | Lazy schema loading at 200+ tool scale, MCP integration patterns |
| [05](./05-feedback-loop-in-context-rl/) | **Feedback loop / in-context RL** | Turning user corrections into permanent behavior change without parameter updates |
| [06](./06-automation-pipelines/) | **Automation pipelines** | End-to-end test pipelines, chat mining workflows |
| [07](./07-test-data-management/) | **Test data management** | Account pool as single source of truth — anti-patterns and the way out |
| [08](./08-results-and-metrics/) | **Results** | The numbers — anonymized but honest |

Each chapter follows the same structure:
1. **The problem** — what's painful, why naive approaches fail
2. **The pattern** — what actually works
3. **The trade-offs** — what we gave up, what surprised us
4. **Generalizable principles** — what transfers beyond this domain

---

## What I believe about agent systems (the short version)

1. **Agents are not just LLM calls — they are systems with state, tools, and feedback loops.**
2. **Memory is more important than model capability for production reliability.** The model gets smarter; the memory ensures it doesn't make the same mistake twice.
3. **Context engineering is the actual core skill.** Anyone can call an LLM; getting the right context loaded at the right time is what separates a chatbot from an agent.
4. **Verify-before-use is non-negotiable.** Persistent memory rots. Every memory entry must carry an age stamp, and the agent must learn to re-verify before acting on old claims.
5. **Multi-agent isn't about more models — it's about smaller context windows per specialist.** Each agent should know less, not more.
6. **The feedback loop is your "RL".** You don't need parameter updates if your corrections become permanent context.
7. **Documentation isn't downstream of the system — it IS the system's exposed surface to humans.** Treat it like code.
8. **Trust user corrections more than your own confidence.** When the user says "no, do it this way", that's a high-quality signal — write it down.

---

## A note on what's NOT here

I've intentionally **excluded all proprietary information**:
- No service names, endpoints, or internal URLs
- No customer data, employee names, or organizational details
- No specific tool brands tied to my employer
- No real UIDs, sessions, or credentials of any kind

What remains is **the methodology and the patterns** — which are the parts that transfer.

Where I cite numbers (QPS, time savings, account counts), those are generic enough that they don't identify any specific system, but specific enough to be honest about scale.

---

## How to read this

- **If you're hiring** — start with chapter 8 (results), then 01 (architecture), then a deep-dive chapter that matches your role.
- **If you're building agent systems** — start with 02 (memory) and 05 (feedback loop). Those are the patterns I wish someone had told me about a year ago.
- **If you're skeptical** — start with 04 (tool use) where the failure modes are most concrete.

---

## Tech context

These agents were built on top of an LLM-coding-agent runtime (the specific one is public knowledge but unrelated to my employer). The patterns are framework-agnostic — they apply equally to LangGraph, Dify, AutoGPT, custom agent frameworks, or rolling your own.

What matters is not the framework; it's:
- Persistent structured memory
- Tool calling
- Skill / sub-agent dispatch
- Context window control

All four are commodity capabilities now. The interesting work is what you do with them.

---

## License

CC BY 4.0 — attribute and reuse freely. Drop me a note if you use these patterns somewhere; I'd love to hear about it.

---

> **Contact**: Add your name / email / LinkedIn here when publishing.
