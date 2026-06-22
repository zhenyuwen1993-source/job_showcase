/* ===========================================================
   Content model + rendering for the methodology site.
   All text is derived from the portfolio markdown chapters.
   =========================================================== */

const SCALE = [
  { num: "10s", lbl: "Internal services owned, with a similar count of external integrations" },
  { num: "Dozens", lbl: "Public API methods across multiple functional modules" },
  { num: "100s", lbl: "Test accounts pooled across many regulatory regions" },
  { num: "100k+", lbl: "QPS at the storage layer for hot paths" },
  { num: "~12mo", lbl: "Of production iteration behind every pattern here" },
];

const BELIEFS = [
  ["Agents are systems, not LLM calls.", "They have state, tools, and feedback loops — design them as such."],
  ["Memory beats model capability.", "The model gets smarter; the memory ensures it doesn't make the same mistake twice."],
  ["Context engineering is the core skill.", "Anyone can call an LLM. Loading the right context at the right time is what makes an agent."],
  ["Verify-before-use is non-negotiable.", "Persistent memory rots. Every entry carries an age stamp; re-verify before acting on old claims."],
  ["Multi-agent means smaller context per specialist.", "It's not about more models. Each agent should know less, not more."],
  ["The feedback loop is your RL.", "You don't need parameter updates if your corrections become permanent context."],
  ["Documentation IS the system's surface to humans.", "It isn't downstream of the system. Treat it like code."],
  ["Trust user corrections over your own confidence.", "\"No, do it this way\" is a high-quality signal — write it down."],
];

const CHAPTERS = [
  {
    n: "01", id: "ch01", title: "Multi-Agent Architecture", tag: "Supervisor → Specialist · context isolation",
    lede: "Multi-agent isn't about more models — it's about smaller context windows per specialist. Every agent must earn its existence.",
    sections: [
      ["An agent earns its place only if it has", [
        "<b>A tool set</b> that doesn't make sense to share, OR",
        "<b>A context</b> that would pollute another agent's reasoning, OR",
        "<b>A different mode</b> — sync vs async, planning vs execution.",
      ]],
      ["The supervisor stays boring", [
        "Parses intent, picks specialist(s), <b>then gets out of the way</b>.",
        "No business logic, no long reasoning chains. If the supervisor prompt is &gt;30 lines, you're building a monolith.",
        "Routes on <b>declared triggers</b>, not keywords — keyword routing fails by query #100.",
      ]],
      ["Context ownership (the part that bites everyone)", [
        "80% of the time: the specialist interprets raw data and returns a ~1KB summary.",
        "Pushing raw JSON through the supervisor silently rebuilds the monolith — I once grew an 800-line supervisor this way.",
        "8 agents, stable for months. The right count is the one that doesn't change for six months.",
      ]],
    ],
    foot: ["README.md", "patterns.md", "case-study-oncall-agent.md"],
    dir: "01-multi-agent-architecture",
  },
  {
    n: "02", id: "ch02", title: "Memory & Context Engineering", tag: "Three tiers · structured persistent memory",
    lede: "Persistent, structured, typed memory is the difference between a chatbot and an agent that doesn't repeat its mistakes.",
    sections: [
      ["Three tiers of context", [
        "<b>Identity</b> (permanent): who the agent is, default behavior, scope.",
        "<b>Memory</b> (cross-session): preferences, learned corrections, project state, references.",
        "<b>Task</b> (single session): the current files, question, intermediate state — keep it small.",
      ]],
      ["Four memory types, one index", [
        "<b>user</b> / <b>feedback</b> / <b>project</b> / <b>reference</b> — each with a different decay rate.",
        "An always-loaded <b>INDEX.md</b> holds one &lt;150-char line per entry; full files load only when relevant.",
        "Eager about <i>what the agent knows</i>, lazy about <i>loading content</i>.",
      ]],
      ["Write discipline", [
        "Write on four events: a correction, an explicit \"remember\", a non-obvious project fact, a stable reference.",
        "Litmus test: would this be valuable in a future session with no prompt? If not, don't write it.",
        "Never auto-prune. Mark <b>deprecated</b> rather than delete.",
      ]],
    ],
    foot: ["README.md", "persistent-structured-memory.md", "verify-before-use.md"],
    dir: "02-memory-and-context-engineering",
  },
  {
    n: "03", id: "ch03", title: "Knowledge Base as Code", tag: "Versioned · reviewed · live-verified",
    lede: "If it's not in git, indexed, and verified, it's not a KB — it's a graveyard. The KB needs the same rigor as production code.",
    sections: [
      ["Trust is the whole game", [
        "<b>Live-system verification</b>: \"12 downstream dependencies\" comes from a real APM query, not memory.",
        "<b>Last-verified timestamps</b> + stable cross-references. One stale claim kills trust in the whole KB.",
        "<b>Anti-patterns documented</b>: the most valuable doc says why the tempting approach fails.",
      ]],
      ["What I refuse to document", [
        "One-off bug fixes (those are commit messages), unsupported opinions, speculative plans.",
        "Anything already clear in well-named code, or anything better expressed as a runnable script.",
        "The rule: if a doc could be replaced by reading code or running a script, replace it.",
      ]],
      ["Cost & ROI", [
        "~5% engineering overhead total; easily 10x ROI on any non-trivial system.",
        "Smaller, more linked files are a one-way ratchet — monolithic docs become unmaintainable.",
        "Next time: write the design doc first, and build link/path verification into CI.",
      ]],
    ],
    foot: ["README.md", "three-tier-doc-structure.md", "apm-driven-discovery.md"],
    dir: "03-knowledge-base-as-code",
  },
  {
    n: "04", id: "ch04", title: "Tool Use & Orchestration", tag: "Lazy loading at 200+ tools · MCP",
    lede: "At hundreds of tools, eager loading kills you. Lazy schemas, intent-based discovery, and explicit boundaries make scale work.",
    sections: [
      ["Lazy loading pattern", [
        "Agent starts with a <b>catalog</b> — name + one line, no full schema.",
        "On decision, it loads the schema for that tool, then invokes it. You pay only for tools you use.",
        "Discovery is RAG-over-tools: search the catalog by intent. Scales to thousands.",
      ]],
      ["Tools are an API — shape matters", [
        "High-level (push complexity into the tool), <b>structured output</b>, <b>fail loudly</b>, idempotent when possible.",
        "The agent is your user: what's hard to use right is bad UX.",
        "Tools should encode domain knowledge — don't push it onto the agent.",
      ]],
      ["Anti-patterns", [
        "One mega <code>query()</code> tool (you've built an agent inside a tool).",
        "One tool per micro-operation (hundreds of near-identical signatures).",
        "Tools requiring deep domain knowledge the agent doesn't have.",
      ]],
    ],
    foot: ["README.md", "lazy-tool-loading.md", "mcp-integration-patterns.md"],
    dir: "04-tool-use-and-orchestration",
  },
  {
    n: "05", id: "ch05", title: "Feedback Loop / In-Context RL", tag: "Correction → memory → recall → behavior",
    lede: "Corrections that don't persist must be repeated forever. The loop turns a single correction into durable behavior change.",
    sections: [
      ["The four-stage loop", [
        "User feedback → extract the durable lesson → write a memory entry → recall before the relevant action.",
        "Each stage has a failure mode: silent users, wrong lessons, vague entries, mis-timed recall.",
      ]],
      ["Always save the why", [
        "Not the instance (\"don't run rm at 3pm\") and not the over-broad rule — save the <b>reason</b>.",
        "Rules without reasons don't survive edge cases. The why lets future-you judge.",
      ]],
      ["Confirmations are training data too", [
        "Only saving corrections drifts you toward over-cautious behavior — all \"don'ts\", no \"do this again\".",
        "When the user says \"yes, exactly\", save it as a validated pattern.",
        "Pair memory with mechanism: a guard hook + memory entry made one failure literally unrepeatable.",
      ]],
    ],
    foot: ["README.md", "correction-to-memory-pipeline.md"],
    dir: "05-feedback-loop-in-context-rl",
  },
  {
    n: "06", id: "ch06", title: "Automation Pipelines", tag: "End-to-end workflows · checkpoints",
    lede: "The interesting agentic systems are pipelines with chat as the interface — not chats with tools as the capability.",
    sections: [
      ["Why pipelines over chats", [
        "<b>Throughput</b> (8 hours of work overnight), <b>consistency</b> (same steps every time), <b>composability</b> (webhooks, schedules).",
        "Checkpoints are the trust contract: act inside the boundary, wait at the checkpoint, act again after approval.",
      ]],
      ["The pipeline I run most", [
        "Template ID → log search → extract → save pool → read-verify → UI automation → localization → report.",
        "~3 hours autonomous for ~30 accounts vs 1-2 days manual, at a much lower error rate.",
      ]],
      ["Engineering discipline", [
        "<b>Idempotency is mandatory</b> — agents retry; non-idempotent steps corrupt data.",
        "<b>State persistence</b> per step enables resume-from-failure instead of full restart.",
        "<b>Reports are read; logs are not</b> — lead with the headline (\"158 tests, 100% pass\").",
      ]],
    ],
    foot: ["README.md", "end-to-end-template-pipeline.md", "chat-mining-workflow.md"],
    dir: "06-automation-pipelines",
  },
  {
    n: "07", id: "ch07", title: "Test Data Management", tag: "Account pool as single source of truth",
    lede: "Test data is infrastructure. Treat it like infrastructure, not a side-effect — one structured pool, owned and maintained.",
    sections: [
      ["One queryable pool", [
        "Every account with the properties needed to use it: region, type, currency, status, <b>last verified</b>, owner, special tags.",
        "When one breaks, find a substitute by querying properties. A bare list of UIDs is barely better than chat scroll-back.",
      ]],
      ["Lifecycle & honesty", [
        "Provisioned → Active → Degraded → Quarantined → Retired. The pool tracks state.",
        "Beware accounts that <i>look</i> fine but carry history. Verify preconditions per-test; reserve pristine accounts.",
      ]],
      ["The credential exception", [
        "Never commit credentials — except purpose-built test accounts, scoped to test environments, documented as a deliberate exception.",
        "Refresh weekly (auth sweep, quarantine, replenish) or the pool slowly bleeds out.",
      ]],
    ],
    foot: ["README.md", "account-pool-as-single-source.md"],
    dir: "07-test-data-management",
  },
  {
    n: "08", id: "ch08", title: "Results & Metrics", tag: "Anonymized but honest",
    lede: "The unglamorous infrastructure was 95% of the work; pure prompt engineering was 5%. That ratio matches my experience.",
    sections: [
      ["What surprised me", [
        "<b>Memory &gt; tools.</b> A tool adds one capability; a memory entry compounds for life.",
        "<b>Context &gt; prompts.</b> Context decisions had 10x the impact of prompt tuning.",
        "<b>The KB is the agent.</b> A weak model with a great KB beats a strong model with none on domain tasks.",
      ]],
      ["What worked less well (honest)", [
        "Cross-region orchestration needed manual fallback in ~20% of cases.",
        "Truly novel debugging — agents are great at recurring problems, weak at brand-new ones.",
        "~5% of UI test runs fail for non-product reasons; KB maintenance took ongoing discipline.",
      ]],
      ["The compound effect", [
        "By month 12: ~200 skills, ~150 KB docs, ~50 memory entries, ~10 pipelines.",
        "None special in isolation; together they made the agent operationally indispensable.",
        "The system isn't novel — it's unglamorous infrastructure done carefully. That gap is the opportunity.",
      ]],
    ],
    foot: ["outcomes-anonymized.md"],
    dir: "08-results-and-metrics",
  },
];

const METRICS = [
  { label: "On-call triage time per ticket", before: "15–30 min", after: "2–5 min" },
  { label: "End-to-end test pipeline per template", before: "1–2 days", after: "~3 hours" },
  { label: "Knowledge base coverage", before: "~30%", after: "~95%" },
  { label: "Active engineer time per pipeline run", before: "~15 hrs", after: "~30 min" },
  { label: "Time to onboard a new on-call engineer", before: "2–3 weeks", after: "3–5 days" },
  { label: "Recurring questions pinged to me", before: "baseline", after: "−70%" },
];

const TIME_SPLIT = [
  ["Building / maintaining pipelines", 25],
  ["Building / maintaining skills", 25],
  ["Building / maintaining KB", 20],
  ["Tool integration (MCP, CLI wrapping)", 15],
  ["Memory + context engineering", 10],
  ["Pure prompt engineering", 5],
];

const SURPRISES = [
  ["Memory is more valuable than tools", "A new tool helps the agent do one more thing. A memory entry teaches it something for life — compounding returns."],
  ["Context engineering > prompt engineering", "First month tuning prompts; the next eleven on what to include in context. Context had 10x the impact."],
  ["The KB is the agent", "Quality is dominated by what knowledge it can recall, not raw model capability."],
  ["Multi-agent helped less than expected", "Single-agent with good context handled 80% of cases. Don't reach for multi-agent until it's provably insufficient."],
];

const DIAGRAMS = [
  {
    title: "Core architecture — Supervisor → Specialist",
    sub: "Chapter 01. The supervisor routes on intent and gets out of the way; specialists return interpretations, not raw JSON.",
    code: `flowchart TD
    U["User request"] --> S{"Supervisor<br/>lightweight router<br/>no business logic"}
    S -->|"intent: triage"| A["Specialist A<br/>On-call diagnosis"]
    S -->|"intent: verify scenario"| B["Specialist B<br/>Test pipeline"]
    S -->|"intent: docs"| C["Specialist C<br/>Doc generation"]
    A --> TA["Tools: RPC / logs"]
    B --> TB["Tools: UI automation / device farm"]
    C --> TC["Tools: doc gen / search"]
    A -.->|"returns ~1KB interpretation, not raw JSON"| S
    B -.->|"structured result"| S
    C -.->|"structured result"| S`,
  },
  {
    title: "The feedback loop — correction becomes permanent behavior",
    sub: "Chapters 05 + 02. A single user correction is written to age-stamped memory, recalled, and verified before acting.",
    code: `flowchart LR
    C["User correction<br/>'no, do it this way'"] --> M["Write structured memory<br/>+ age timestamp"]
    M --> R["Next relevant task:<br/>recall memory"]
    R --> V{"Verify before use:<br/>is the memory stale?"}
    V -->|"fresh"| ACT["Act on memory"]
    V -->|"stale"| RV["Re-verify, then act"]
    ACT --> C
    RV --> C`,
  },
  {
    title: "Three-tier context loading + lazy tool loading",
    sub: "Chapters 02 + 04. Always-on identity & index, recall-by-relevance memory, on-demand raw data — plus a tool catalog that loads full schemas only when matched.",
    code: `flowchart TB
    REQ["Incoming task"] --> L1["Tier 1: always present<br/>identity / prefs / index"]
    REQ --> L2["Tier 2: recalled by relevance<br/>memory files"]
    REQ --> L3["Tier 3: pulled on demand<br/>raw data / large docs"]
    subgraph Tools["Tools: 200+ scale"]
      CAT["Load catalog only<br/>name + one line"] -->|"when matched to need"| SCH["Then fetch full schema"]
    end
    L3 --> Tools`,
  },
];

/* ---------------- Rendering ---------------- */
const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
const REPO = "https://github.com/zhenyuwen1993-source/job_showcase/blob/main";

function renderScale() {
  const root = document.getElementById("scale");
  SCALE.forEach(s => root.appendChild(el(
    `<div class="stat"><div class="num">${s.num}</div><div class="lbl">${s.lbl}</div></div>`)));
}

function renderBeliefs() {
  const root = document.getElementById("beliefs");
  BELIEFS.forEach((b, i) => root.appendChild(el(
    `<div class="belief"><div class="n">${i+1}</div><p><b>${b[0]}</b> ${b[1]}</p></div>`)));
}

function renderChapters() {
  const root = document.getElementById("chapters");
  CHAPTERS.forEach(c => {
    const secs = c.sections.map(s =>
      `<h4>${s[0]}</h4><ul>${s[1].map(li => `<li>${li}</li>`).join("")}</ul>`).join("");
    const foot = c.foot.map(f =>
      `<a href="${REPO}/${c.dir}/${f}" target="_blank" rel="noopener">${f} ↗</a>`).join("");
    const card = el(`
      <article class="chapter" id="${c.id}">
        <div class="ch-head">
          <div class="ch-num">${c.n}</div>
          <div class="ch-title"><h3>${c.title}</h3><div class="tag">${c.tag}</div></div>
          <div class="ch-toggle">+</div>
        </div>
        <div class="ch-body">
          <p class="ch-lede">${c.lede}</p>
          <div class="ch-detail"><div class="ch-detail-inner">${secs}</div></div>
        </div>
        <div class="ch-foot">${foot}</div>
      </article>`);
    card.querySelector(".ch-head").addEventListener("click", () => card.classList.toggle("open"));
    root.appendChild(card);
  });
}

function renderMetrics() {
  const root = document.getElementById("metrics");
  METRICS.forEach(m => root.appendChild(el(`
    <div class="metric">
      <div class="label">${m.label}</div>
      <div class="ba">
        <span class="before">${m.before}</span>
        <span class="arrow">→</span>
        <span class="after">${m.after}</span>
      </div>
    </div>`)));
}

function renderTimeSplit() {
  const root = document.getElementById("timesplit-bars");
  TIME_SPLIT.forEach(([name, pct]) => root.appendChild(el(`
    <div class="bar-row">
      <div class="name">${name}</div>
      <div class="bar-track"><div class="bar-fill" style="width:${pct*4}%"></div></div>
      <div class="pct">${pct}%</div>
    </div>`)));
}

function renderSurprises() {
  const root = document.getElementById("surprises");
  SURPRISES.forEach(s => root.appendChild(el(
    `<div class="surprise"><h4>${s[0]}</h4><p>${s[1]}</p></div>`)));
}

function renderDiagrams() {
  const root = document.getElementById("diagrams");
  DIAGRAMS.forEach((d, i) => root.appendChild(el(`
    <div class="diagram-card" id="diagram-${i}">
      <h3>${d.title}</h3>
      <p class="sub">${d.sub}</p>
      <div class="mermaid">${d.code}</div>
      <pre class="mermaid-fallback">${d.code.replace(/</g,"&lt;")}</pre>
    </div>`)));
}

function initMermaid() {
  if (!window.mermaid) {
    document.querySelectorAll(".diagram-card").forEach(c => c.classList.add("failed"));
    return;
  }
  try {
    window.mermaid.initialize({
      startOnLoad: false,
      theme: "dark",
      themeVariables: {
        background: "#141b2b", primaryColor: "#182032", primaryTextColor: "#e6ecf5",
        primaryBorderColor: "#324768", lineColor: "#5eead4", fontFamily: "Inter, sans-serif",
      },
    });
    window.mermaid.run({ querySelector: ".mermaid" }).catch(() =>
      document.querySelectorAll(".diagram-card").forEach(c => c.classList.add("failed")));
  } catch (e) {
    document.querySelectorAll(".diagram-card").forEach(c => c.classList.add("failed"));
  }
}

document.addEventListener("DOMContentLoaded", () => {
  renderScale();
  renderBeliefs();
  renderChapters();
  renderMetrics();
  renderTimeSplit();
  renderSurprises();
  renderDiagrams();
  document.getElementById("year").textContent = new Date().getFullYear();
  // Mermaid may load async; give it a tick.
  if (document.readyState === "complete") initMermaid();
  else window.addEventListener("load", () => setTimeout(initMermaid, 60));
});
