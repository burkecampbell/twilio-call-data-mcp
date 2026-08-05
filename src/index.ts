#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { TwilioClient } from "./lib/twilio-client.js";
import { searchCallsSchema, searchCalls } from "./tools/search-calls.js";
import { getCallSchema, getCall } from "./tools/get-call.js";
import { getRecordingSchema, getRecording } from "./tools/get-recording.js";
import { listAgentsSchema, listAgents } from "./tools/list-agents.js";
import {
  getAgentActivitySchema,
  getAgentActivity,
} from "./tools/get-agent-activity.js";
import { callSummarySchema, callSummary } from "./tools/call-summary.js";

function getConfig() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const workspaceSid = process.env.TWILIO_WORKSPACE_SID;

  if (!accountSid || !authToken) {
    console.error(
      "Missing required environment variables: TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN"
    );
    process.exit(1);
  }

  return { accountSid, authToken, workspaceSid };
}

async function main() {
  const config = getConfig();
  const twilioClient = new TwilioClient(config);

  const server = new McpServer({
    name: "twilio-call-data",
    version: "1.0.0",
  });

  server.tool(
    "search_calls",
    "Search and filter Twilio call records by date range, phone number, direction, status, minimum duration, or agent. Returns rows plus a pagination cursor. Duration fields are labeled with their source and measurement definition — CDR duration (ring to hangup) and TaskRouter talk time (agent audio open) are never conflated.",
    searchCallsSchema.shape,
    async (params) => {
      const result = await searchCalls(twilioClient, params);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    "get_call",
    "Get full detail for a single call by SID, including child legs. Both CDR duration (ring to hangup) and TaskRouter talk time (agent audio open) are returned with explicit source labels.",
    getCallSchema.shape,
    async (params) => {
      const result = await getCall(twilioClient, params);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    "get_recording",
    "Get recording metadata for a call: signed URL with expiry, duration, and transcript if available. Never returns audio bytes.",
    getRecordingSchema.shape,
    async (params) => {
      const result = await getRecording(twilioClient, params);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    "list_agents",
    "List the TaskRouter worker roster with each agent's current activity status.",
    listAgentsSchema.shape,
    async (params) => {
      const result = await listAgents(twilioClient, params);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    "get_agent_activity",
    "Get activity history and reservation history for a single TaskRouter worker over a time window. Includes summary statistics with explicitly labeled duration sources.",
    getAgentActivitySchema.shape,
    async (params) => {
      const result = await getAgentActivity(twilioClient, params);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    "call_summary",
    "Aggregate call data by day, agent, or queue over a date range. Returns counts, talk time, and abandonment rate. Duration fields always carry their source label — CDR and TaskRouter numbers are never mixed.",
    callSummarySchema.shape,
    async (params) => {
      const result = await callSummary(twilioClient, params);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
