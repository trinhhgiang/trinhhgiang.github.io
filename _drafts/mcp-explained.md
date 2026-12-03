---
title: "Model Context Protocol (MCP): Connecting LLMs to External Tools"
description: "How MCP standardises the connection between LLM applications and tools: hosts, clients and servers, the three server primitives, and the transport layer."
date: 2026-11-25
category: "AI Agents"
tags:
  - MCP
  - LLM
  - Tool Use
draft: true
cover: cover.svg
cover_alt: "Abstract diagram of a host node connected to several tool servers"
---

> [!WARNING]
> **Example draft for layout testing.** Not yet reviewed. Check every protocol detail against the current MCP specification before publishing.

Every LLM application that calls tools ends up writing the same glue: describe the tool to the model, validate the arguments, run the call, return the result. The Model Context Protocol (MCP), published by Anthropic in November 2024, standardises that glue so a tool integration written once can be used by any compatible application.

## Architecture: hosts, clients, servers

MCP has three roles:

- **Host** — the application the user interacts with, such as an IDE, a chat app or an agent runtime.
- **Client** — a connector inside the host. Each client keeps a 1:1 session with one server.
- **Server** — a program that exposes capabilities: reading files, querying a database, calling a SaaS API.

![Diagram: a host contains three MCP clients, each connected to its own MCP server over JSON-RPC 2.0](/images/blog/mcp-explained/architecture.svg "A host runs one MCP client per server connection. Servers can run locally (stdio) or remotely (HTTP).")

All messages are JSON-RPC 2.0 requests, responses and notifications. A session starts with an `initialize` handshake in which both sides declare the protocol version and the capabilities they support.

## The three server primitives

| Primitive | Controlled by | Typical use |
|---|---|---|
| **Tools** | The model | Actions with side effects or computation: `search_issues`, `run_query` |
| **Resources** | The application | Read-only context: file contents, database schemas |
| **Prompts** | The user | Reusable templates, often surfaced as slash commands |

The "controlled by" column matters for safety. A model can decide to call a tool on its own, so tools deserve the strictest validation and, for destructive actions, a human confirmation step in the host.

### Discovering and calling tools

A client lists tools with `tools/list` and invokes one with `tools/call`. Each tool carries a JSON Schema for its input:

```json
{
  "name": "get_forecast",
  "description": "Get the weather forecast for a city.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "city": { "type": "string" },
      "days": { "type": "integer", "minimum": 1, "maximum": 7 }
    },
    "required": ["city"]
  }
}
```

## Writing a server in Python

The official Python SDK provides a high-level `FastMCP` class that derives the schema from type hints and the docstring:

```python
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("weather")


@mcp.tool()
def get_forecast(city: str, days: int = 3) -> str:
    """Get the weather forecast for a city."""
    if not 1 <= days <= 7:
        raise ValueError("days must be between 1 and 7")
    return fetch_forecast(city, days)  # your own implementation


if __name__ == "__main__":
    mcp.run()  # stdio transport by default
```

> [!IMPORTANT]
> A tool's description is part of the prompt. Write it for the model: say what the tool does, when to use it, and what the arguments mean. Vague descriptions are the most common reason a model calls the wrong tool.

## Transports

MCP separates the message format from how messages travel:

stdio
: The host starts the server as a subprocess and exchanges messages over standard input and output. Simple and private — ideal for local tools.

Streamable HTTP
: The server runs as an independent HTTP service and can stream responses. Needed for remote, multi-user servers, and the place where authentication becomes important.

> [!CAUTION]
> A local stdio server runs with the user's permissions. Only install servers you trust, and review what a tool can do before letting a model call it without confirmation.

## Where MCP stops

MCP answers "how does an agent use a tool?". It does not define how two autonomous agents delegate work to each other — that is the problem the A2A protocol addresses.
