import 'dotenv/config';
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";

const anthropicApiKey = process.env.ANTHROPIC_API_KEY;
if (!anthropicApiKey) {
  console.error("Missing ANTHROPIC_API_KEY in environment");
  process.exit(1);
}

const client = new Anthropic({ apiKey: anthropicApiKey });

const mcpServer = new McpServer({
  name: "claude-mcp-server",
  version: "1.0.0",
});

// List available Claude models
mcpServer.registerTool(
  "list_models",
  {
    title: "List Claude models",
    description: "Returns a curated list of supported Claude model IDs",
  },
  async () => {
    const models = [
      "claude-3-7-sonnet-20250219",
      "claude-3-7-sonnet-latest",
      "claude-3-5-sonnet-latest",
      "claude-3-5-haiku-latest",
      "claude-3-opus-latest",
    ];
    return {
      content: [
        {
          type: "text",
          text: models.join("\n"),
        },
      ],
      structuredContent: { models },
    };
  }
);

// Simple chat completion with Claude
mcpServer.registerTool(
  "claude_chat",
  {
    title: "Claude chat completion",
    description: "Send a prompt to Claude and get a response",
    inputSchema: {
      model: z
        .string()
        .default("claude-3-7-sonnet-20250219")
        .describe("Claude model ID"),
      system: z.string().optional().describe("System prompt"),
      prompt: z.string().describe("User message"),
      max_tokens: z
        .number()
        .int()
        .min(1)
        .max(4096)
        .default(1024)
        .describe("Max tokens for response"),
      temperature: z
        .number()
        .min(0)
        .max(2)
        .default(0.7)
        .describe("Sampling temperature"),
    },
  },
  async ({ model, system, prompt, max_tokens, temperature }) => {
    const message = await client.messages.create({
      model,
      max_tokens,
      temperature,
      system,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    const text = message.content
      .map((c) => (c.type === "text" ? c.text : ""))
      .join("")
      .trim();

    return {
      content: [
        {
          type: "text",
          text: text || "",
        },
      ],
      structuredContent: message,
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await mcpServer.connect(transport);
  console.log("Claude MCP server running on stdio");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

