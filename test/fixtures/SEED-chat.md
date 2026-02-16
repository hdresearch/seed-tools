+++
id = "seed-chat"
name = "Chat"
version = "0.5.0"
spec_version = "0.5"
spec_url = "https://specs.vers.sh/seeds/v0.5"
spec_checksum = "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2"
description = "Core chat messaging seed for agent-to-agent and agent-to-human communication"
author = "vers-team"
status = "stable"
tags = ["core", "communication"]
capabilities_provided = ["messaging", "threads", "reactions"]
capabilities_required = ["identity", "storage"]
protocol = "chat-v1"
dependencies = ["seed-identity"]
+++

# Chat Seed

The Chat seed provides core messaging capabilities for the fleet.

## Capabilities

- **messaging**: Send and receive messages between agents
- **threads**: Organize messages into threaded conversations
- **reactions**: React to messages with emoji or structured responses

## Protocol

Uses `chat-v1` protocol for message formatting and delivery.
