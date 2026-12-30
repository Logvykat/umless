import { createMcpHandler } from "mcp-handler";
import {
  RESOURCE_MIME_TYPE,
  registerAppResource,
  registerAppTool,
} from "@modelcontextprotocol/ext-apps/server";
import { VIEW } from "./view.generated";

/**
 * A test, not the product: finds out whether the mic and Whisper work inside a chat app.
 * It stores nothing and receives no audio. Bump the version in the address after a
 * change, since chat apps keep views by address.
 */
const VIEW_URI = "ui://umless/mcp-test-1.html";

const handler = createMcpHandler(
  (server) => {
    registerAppTool(
      server,
      "umless_mcp_test",
      {
        title: "Umless MCP test",
        description:
          "Opens a small panel that checks whether the microphone and on-device speech recognition work inside this chat app. Use it when the user asks to run the Umless test.",
        annotations: { readOnlyHint: true, openWorldHint: false },
        _meta: { ui: { resourceUri: VIEW_URI } },
      },
      async () => ({
        content: [
          { type: "text", text: "The test panel is open. The user presses Start and sends the report." },
        ],
      })
    );

    registerAppResource(
      server,
      "Umless MCP test panel",
      VIEW_URI,
      { mimeType: RESOURCE_MIME_TYPE },
      async () => ({
        contents: [
          {
            uri: VIEW_URI,
            mimeType: RESOURCE_MIME_TYPE,
            text: VIEW,
            _meta: {
              ui: {
                prefersBorder: true,
                permissions: { microphone: {} },
                csp: {
                  // The library and its WebAssembly, then the model and where it redirects to.
                  resourceDomains: ["https://cdn.jsdelivr.net"],
                  connectDomains: [
                    "https://cdn.jsdelivr.net",
                    "https://huggingface.co",
                    "https://*.huggingface.co",
                    "https://*.hf.co",
                  ],
                },
              },
            },
          },
        ],
      })
    );
  },
  { serverInfo: { name: "umless-mcp-test", version: "0.1.0" } }
);

export { handler as GET, handler as POST };
