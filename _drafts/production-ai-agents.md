---
title: "Building Production-Ready AI Agents: Architecture and Engineering Considerations"
description: "Why agent demos break in production, and the engineering controls that make them dependable: step budgets, tool contracts, observability and evaluation."
date: 2026-11-18
category: "AI Engineering"
tags:
  - AI Agents
  - LLM Evaluation
  - AI Architecture
  - Observability
draft: true
cover: cover.svg
cover_alt: "Abstract diagram of an agent loop drawn as a cycle of nodes"
---

> [!WARNING]
> **Example draft for layout testing.** The structure is final; the content still needs real measurements and review before publishing.

An agent that works in a demo runs a handful of happy-path conversations. An agent in production runs thousands of sessions with ambiguous inputs, slow tools and partial failures. The gap between the two is mostly ordinary software engineering applied to an unusual component.

## Reliability compounds across steps

An agent that completes a task in $$n$$ sequential steps, each succeeding independently with probability $$p$$, finishes the whole task with probability

$$
P_{\text{task}} = \prod_{i=1}^{n} p_i = p^{\,n}
$$

With $$p = 0.95$$ and $$n = 10$$, $$P_{\text{task}} \approx 0.60$$. Per-step accuracy that looks excellent in isolation still fails four tasks in ten. Two consequences follow:

1. **Shorter plans are more reliable.** Collapse steps that do not need a model decision into deterministic code.
2. **Recovery matters as much as accuracy.** A step that can detect its own failure and retry changes the maths far more than a slightly better prompt.

## Architecture of the loop

### Bound every loop

The core of most agents is a loop: call the model, execute the requested tool, append the result, repeat. Every production loop needs explicit budgets.

```python
from dataclasses import dataclass


@dataclass
class Budget:
    max_steps: int = 12
    max_tool_seconds: float = 30.0
    max_cost_usd: float = 0.50


def run_agent(task: str, llm, tools: dict, budget: Budget) -> str:
    messages = [{"role": "user", "content": task}]
    cost = 0.0
    for step in range(budget.max_steps):
        reply = llm.complete(messages)
        cost += reply.cost_usd
        if cost > budget.max_cost_usd:
            return escalate(messages, reason="cost budget exceeded")
        if reply.tool_call is None:
            return reply.text  # final answer
        result = call_tool_with_timeout(tools, reply.tool_call, timeout=budget.max_tool_seconds)
        messages += [reply.as_message(), result.as_message()]
    return escalate(messages, reason=f"no answer after {budget.max_steps} steps")
```

`escalate` hands the session to a human or a fallback flow, together with the transcript — an agent that knows when to stop is more useful than one that loops until a timeout.

### Treat tools as APIs, not helpers

Tools are the agent's interface to the world. Give them the same rigour as a public API:

- **Typed, validated inputs.** Reject bad arguments with a message the model can act on.
- **Idempotency.** A retried `create_ticket` call must not create two tickets.
- **Small, specific surface.** Ten focused tools beat one `execute_sql` tool with full access.

```typescript
// The error text is written for the model: it says what was wrong and how to fix it.
function validateRefund(input: { orderId: string; amountCents: number }): string | null {
  if (!/^ORD-\d{8}$/.test(input.orderId)) return "orderId must look like ORD-12345678. Look it up with find_order first.";
  if (input.amountCents <= 0) return "amountCents must be a positive integer number of cents.";
  return null;
}
```

## Failure modes and controls

| Failure mode | Symptom | Control |
|---|---|---|
| Infinite or very long loops | Cost spikes, timeouts | Step, time and cost budgets |
| Wrong tool or arguments | Plausible but incorrect results | Narrow tools, schema validation, model-readable errors |
| Tool outage | Agent invents results | Explicit error results, retries with backoff, fallback flow |
| Prompt injection via tool output | Agent follows instructions found in data | Treat tool output as data, restrict high-risk tools, human confirmation |
| Silent quality regressions | Users report worse answers after a prompt change | Offline evaluation set run in CI |

## Observability

#### What to record per step

Log the model input and output, tool name, arguments, latency, token usage and outcome for every step, linked by a session ID. Without step-level traces, a wrong final answer is almost impossible to debug.

#### What to alert on

Alert on rates, not single events: tool error rate, sessions hitting the step budget, and escalation rate. A sudden change in any of them usually means a dependency or prompt changed.

> [!TIP]
> Store traces in a format you can replay. Replaying yesterday's failing sessions against today's prompt is the fastest regression test you will have.

## Evaluation before deployment

Build a fixed set of representative tasks with expected outcomes and run it on every change to prompts, tools or model version. Score what matters for the product — task success, tool-call correctness, cost per task — rather than generic text similarity.

> [!NOTE]
> Keep a slice of the evaluation set for adversarial cases: missing information, conflicting instructions and injected text in tool results.

---

*Next in this series: designing evaluation sets for agent workflows.*
