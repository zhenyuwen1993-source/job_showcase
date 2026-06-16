# APM-Driven Discovery

> The methodology for building service-dependency docs from live monitoring data instead of from memory or design docs.

---

## The problem

When you inherit a complex system, you face a knowledge gap:

- Design docs are years old and don't reflect current reality
- Engineers who built it have moved on
- The code is too large to read end-to-end
- Asking around gives you a piece of the picture, never the whole

How do you build a complete, accurate dependency map?

The honest answer most people don't say: **you ask the running system**.

---

## The approach

Every service in a modern microservice architecture emits monitoring data. Specifically:

- **Application Performance Monitoring (APM)** records every cross-service call with caller / callee / QPS / latency / error rate.
- **Distributed tracing** records the full call graph per request.
- **Service registries** know about every deployed service.

These three sources, combined, give you the **actual current dependency graph** of a system — far more accurate than any design doc.

The methodology: programmatically query monitoring, build the graph, and turn it into documentation.

---

## Step 1: Query upstream/downstream per service

For each service of interest, query the APM platform:

```
GET deps(service=service-x, direction=both, range=1h)

Returns:
{
  upstream: [
    { caller: "service-a", qps: 1064, success_rate: 100% },
    { caller: "service-b", qps: 348, ... },
    ...
  ],
  downstream: [
    { callee: "service-y", qps: 4878, ... },
    ...
  ]
}
```

For each service you care about, this gives you:
- Who calls it (upstream)
- Who it calls (downstream)
- The actual real-world traffic level

This data is more honest than any doc. If a callee shows 0 QPS, the dependency is dead even if the design doc lists it. If a caller shows 1000 QPS, it's load-bearing even if nobody remembered it.

---

## Step 2: Build the graph

Run the query against every service in your domain. Aggregate into edges:

```
edges.tsv:
caller    callee    qps_avg
service-a service-x 1064.3
service-a service-y 348.7
service-x service-z 4878.1
...
```

Now you have a directed graph of the actual call topology.

---

## Step 3: Identify clusters

Group services by:
- Ownership (your team vs others)
- Business domain (auth, billing, payment, ...)
- Traffic tier (entry / aggregation / leaf)

This becomes the structural backbone of your documentation. Each cluster becomes a doc section. Each service becomes a doc page.

---

## Step 4: Write per-service docs from the data

For each service, the doc template becomes:

```markdown
# Service: <name>

## What it does
(this is the only part you have to write from understanding)

## APM-confirmed topology (snapshot date)

### Upstream (who calls me)
| Caller | QPS | Success | Notes |
|---|---|---|---|
| service-a | 1064 | 100% | hot path |
| ...

### Downstream (who I call)
| Callee | QPS | Success | Notes |
|---|---|---|---|
| service-y | 348 | 99.97% | with fallback |
| ...

## How to refresh this data
(command to re-run the query)
```

The bulk of the doc is auto-generated. The "what it does" is the only part requiring human insight.

---

## Why this beats design-doc archaeology

| Approach | Accuracy | Effort | Decay |
|---|---|---|---|
| Read design docs | Low (often years old) | High (reading) | Bad (docs rot) |
| Ask engineers | Medium (memories drift) | High (meetings) | Bad (engineers move on) |
| Read code | High (current truth) | Very high (huge surface) | None (re-read) |
| **APM-driven** | **High (live data)** | **Low (one script)** | **Self-healing (re-run)** |

The APM approach gives you accuracy comparable to reading code, with effort comparable to running a script.

The "self-healing" property is what makes it durable: when the system evolves, you re-run the script and the docs update.

---

## Surprising findings I've had

Building dependency docs from live APM data, I've consistently discovered things that nobody on the team knew:

- **Services nobody knew were callers.** A service in another team was depending on us, with no formal contract.
- **Dead dependencies.** Several "load-bearing" downstream services showed 0 QPS — they'd been deprecated but never removed from code.
- **Misnamed services.** A service everyone called "the X service" was actually called something completely different in deployment.
- **Hidden hot paths.** The service with the highest QPS was one nobody thought about because it was inside a wrapper.

These discoveries alone are worth the effort. The docs are a bonus.

---

## Practical workflow

```bash
# 1. Get list of services in your domain
list_services_in_namespace <domain> > services.txt

# 2. For each, query deps
for service in $(cat services.txt); do
  query_apm_deps --service "$service" --range 1h > "deps/$service.json"
done

# 3. Build adjacency table
python build_graph.py deps/ > edges.tsv

# 4. Generate stub docs
python generate_docs.py edges.tsv > docs/

# 5. Hand-fill the "What it does" sections
# (this is the only manual part)
```

Total time for a 20-service domain: half a day of automation + half a day of writing.

For comparison, doing this by interview-and-design-doc would take a week per service.

---

## Extending: tracing across calls

APM gives you direct caller/callee pairs. For multi-hop traces, you need **distributed tracing**.

A trace shows: "request came in at service A, fanned out to B and C in parallel, B called D, the whole thing took 230ms."

For documentation purposes:
- APM is enough for "who depends on whom"
- Tracing is needed for "what's the actual user-request shape"

Use APM for breadth. Use tracing for depth.

---

## When this approach struggles

It's not universal:

| Situation | Why it struggles |
|---|---|
| Async event-driven systems | APM captures RPCs, not message bus flows |
| Batch / cron systems | APM may not run at the time the batch runs |
| Cross-region / cross-cluster | APM data may be siloed by deployment unit |
| Recently-shipped features | Not enough traffic to show up in metrics yet |

Mitigations:
- For async: query the message bus directly (topic registries, consumer lists)
- For batch: separate audit of cron schedules / scheduler configs
- For cross-region: aggregate across regions explicitly
- For recent features: known limitation; flag the doc as "preliminary"

---

## Generalizable principle

**Living systems should document themselves.**

Static documentation is a snapshot. Living documentation is a query.

The principle generalizes beyond service dependencies:
- **Schema docs**: query the DB introspection, generate the table doc
- **Config docs**: query the config center, generate the namespace doc
- **API docs**: parse the IDL/OpenAPI, generate the interface doc
- **Pipeline docs**: parse the pipeline definitions, generate the workflow doc

Any time you find yourself manually documenting something the system already knows, ask: can I query the system instead?

If yes, build the query once. Documentation becomes self-updating.

If no, accept that this part needs manual documentation and treat it accordingly.

---

## Summary

- Modern systems emit monitoring data that captures the truth about dependencies.
- Use that data as the source of truth for documentation, not design docs or memory.
- Per-service docs become mostly auto-generated, with a small "what it does" section requiring human insight.
- Refresh on demand: when the system evolves, re-run the query, update the doc.
- This approach generalizes: living systems should document themselves wherever possible.

The cost of this method is one initial script. The benefit is decades of accurate, maintainable documentation. It's an obvious win once you've done it once.

But almost no team does it. They keep writing static docs and watching them rot. Don't be that team.
