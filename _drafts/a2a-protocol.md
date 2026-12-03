---
title: "Understanding the A2A Protocol: How AI Agents Communicate"
description: "A walkthrough of the Agent2Agent (A2A) protocol: agent cards, tasks, messages and artifacts, and where it fits next to MCP."
date: 2026-12-01
updated: 2026-12-03
category: "AI Agents"
tags:
  - A2A
  - Multi-Agent Systems
  - AI Architecture
featured: true
draft: true
cover: cover.svg
cover_alt: "Abstract diagram of agent nodes exchanging messages across a network"
---

> [!WARNING]
> **Example draft for layout testing.** This article has not been researched or reviewed yet. Facts marked *TODO: verify* must be checked against the current A2A specification before publishing.

When two agents built by different teams need to cooperate, they need a shared contract: how to discover each other, how to hand over work, and how to report progress. The Agent2Agent (A2A) protocol is an open specification for exactly that contract. It was introduced by Google in April 2025 and later moved to the Linux Foundation. *TODO: verify dates and governance details.*

This article covers the core objects of the protocol and how a request flows between a client agent and a remote agent.

## The problem A2A solves

Most agent frameworks are good at orchestrating agents **inside one process**. Cooperation across organisational or vendor boundaries is harder:

- Each agent is a black box with its own framework, model and memory.
- Work can take seconds or hours, so a single request/response is not enough.
- Agents may need to ask the caller for more input before they can finish.

A2A treats a remote agent as an *opaque service*: the caller does not see its prompts, tools or internal state, only the messages and results it chooses to expose.

## Core concepts

### Agent Card

An Agent Card is a JSON document that describes an agent: its name, endpoint, supported capabilities (for example streaming), authentication requirements and the skills it offers. Clients fetch it to decide whether, and how, to call the agent. It is typically served from a well-known path on the agent's domain. *TODO: verify the current well-known path name.*

```json
{
  "name": "invoice-agent",
  "description": "Extracts and validates line items from supplier invoices.",
  "url": "https://agents.example.com/a2a",
  "version": "1.0.0",
  "capabilities": { "streaming": true, "pushNotifications": false },
  "defaultInputModes": ["text/plain", "application/pdf"],
  "defaultOutputModes": ["application/json"],
  "skills": [
    {
      "id": "extract-line-items",
      "name": "Extract line items",
      "description": "Returns structured line items for a PDF invoice."
    }
  ]
}
```

### Tasks, messages and artifacts

| Object | What it represents | Produced by |
|---|---|---|
| **Task** | A unit of work with an ID and a lifecycle state | Remote agent |
| **Message** | One turn of communication, made of one or more parts | Client or remote agent |
| **Part** | A piece of content: text, a file, or structured data | Either side |
| **Artifact** | An output of the task, such as a document or JSON result | Remote agent |

A task moves through states such as *submitted*, *working*, *input-required* and *completed* (or *failed* / *canceled*). The `input-required` state is what makes multi-turn collaboration possible: the remote agent can pause and ask the caller for missing information.

#### Why separate messages from artifacts?

Messages carry the *conversation* — status updates, clarifying questions. Artifacts carry the *deliverable*. Keeping them apart lets a client render progress to a user while storing only the final artifacts.

## Request flow

The transport is HTTP with JSON-RPC 2.0 payloads, and long-running work can stream updates over Server-Sent Events.

```mermaid
sequenceDiagram
    participant C as Client agent
    participant R as Remote agent
    C->>R: GET agent card
    R-->>C: Agent Card (skills, auth, capabilities)
    C->>R: send message (new task)
    R-->>C: Task {state: working}
    R-->>C: status update {state: input-required}
    C->>R: send message (same task, extra input)
    R-->>C: Artifact + Task {state: completed}
```

A minimal client call, using plain HTTP so the shape of the JSON-RPC envelope is visible. *TODO: verify the method name against the spec version you target.*

```python
import uuid
import httpx

def send_message(agent_url: str, text: str) -> dict:
    payload = {
        "jsonrpc": "2.0",
        "id": str(uuid.uuid4()),
        "method": "message/send",
        "params": {
            "message": {
                "role": "user",
                "messageId": str(uuid.uuid4()),
                "parts": [{"kind": "text", "text": text}],
            }
        },
    }
    response = httpx.post(agent_url, json=payload, timeout=30.0)
    response.raise_for_status()
    return response.json()["result"]
```

> [!TIP]
> Treat the task ID as the idempotency key for your own bookkeeping. If the network drops mid-stream, poll the task by ID instead of sending the message again.

## A2A and MCP

The two protocols are complementary rather than competing:

- **MCP** connects a model or agent to *tools and data* — the agent stays in control and calls functions.
- **A2A** connects an agent to *another agent* — the remote side decides how to do the work.

A realistic system uses both: an orchestrator talks A2A to specialist agents, and each specialist uses MCP to reach its own tools.

> [!NOTE]
> The [MCP article](/blog/mcp-explained/) in this series covers the tool side in more detail.

## Open questions before publishing

1. Which spec version should the examples target?
2. How are authentication schemes declared in the current Agent Card schema?
3. What do production deployments use for discovery beyond the well-known URL?
