// Ponta desktop guard for Claude Code (desk task 6350, decision 4551, review round 1 finding 1).
// A PreToolUse hook: it refuses the host's own computer use tools and the desktop tools named like Click-Tool, so Windows desktop
// work goes through Ponta Screen. Skydive's tools stay allowed until the comparison in desk task 6304.
// Ordinary file, browser, API and Ponta tools never reach a refusal. Anything it cannot read is let through (fail open),
// so a broken hook never stops the user's other work. Stop and the host's own permissions are unchanged.
// The two patterns equal COMPUTER_USE_TOOL and DASH_DESKTOP_TOOL in worker\src\custom.ts
// (worker\test\desktop-guard-check.mjs checks that they match).
export const COMPUTER_USE_TOOL = /^(?:computer[-_]?use(?:[-_](?:preview|\d{8}))?|computer_\d{8}|mcp__computer[-_]use__computer)$/i;
export const DASH_DESKTOP_TOOL = /^(?:app|launch|state|snapshot|screenshot|clipboard|click|type|resize|switch|scroll|drag|move|shortcut|key|multiselect|multiedit)-tool$/i;
// Task 7071, research item 695: Freefall's desktop tools. Equals FREEFALL_DESKTOP_TOOL in worker\src\custom.ts.
export const FREEFALL_DESKTOP_TOOL = /^freefall_(?:act|point|run_task|observe|set_mode)$/i;
// Task 8430, research 8429: MiniSkydive's four MCP desktop tools. Equals MINISKYDIVE_DESKTOP_TOOL in worker\src\custom.ts.
export const MINISKYDIVE_DESKTOP_TOOL = /^computer_(?:screenshot|action|open|delegate)$/i;
// Review round 2, finding 1: a common Windows desktop server names its tools with no suffix. The hook sees one name at a
// time, not the server's tool set, so it matches the exact capitalised names only. docs\desktop-control.md names the
// limit: another server's tool named exactly Click or Snapshot is refused too.
export const PLAIN_DESKTOP_TOOL = /^(?:App|Snapshot|Screenshot|Click|Type|Scroll|Move|Drag|Shortcut|MultiSelect|MultiEdit|Clipboard)$/;
// Review round 2, finding 3: the Skydive exception is the exact server name skydive, or the plugin's own server, never
// any name that contains the word. The hook cannot see who made a server: docs\desktop-control.md states that limit.
export const SKYDIVE_SERVER = /^(?:skydive|plugin_skydive_skydive)$/i;
// Review round 3, finding 1: a person can add Ponta's own Screen connector under a name such as ponta-screen, and its tools
// are called Click and Screenshot with no prefix. So ponta, or ponta followed by - or _, counts as Ponta's own. A name that
// only contains the word, or runs on from it, does not. docs\desktop-control.md states what a name cannot prove.
export const PONTA_SERVER = /^(?:ponta(?:[-_].*)?|plugin_ponta_.*)$/i;
export const REASON = "Ponta: use Ponta Screen (screen_ tools) for Windows desktop viewing and control. " +
  "If it is unavailable, stop and tell the user. Do not switch to other desktop tools or scripts.";

// Desk task 7020, research item 446: Claude Code 2.1.337 gives hooks an mcp_server object with name, source and built_in.
// built_in is true only on servers Claude Desktop or the VS Code extension runs itself. source says where a server was
// defined: plugin, sdk, or a scope such as user or project. Both are optional: older versions send neither, so the name
// rules below stay as the fallback.
// Ponta's plugin server is the one that arrives with source plugin and a plugin_ponta_ name.
export const PONTA_PLUGIN_SERVER = /^plugin_ponta_.*$/i;
const isDesktopTool = (tool) => COMPUTER_USE_TOOL.test(tool) || DASH_DESKTOP_TOOL.test(tool) || PLAIN_DESKTOP_TOOL.test(tool) || FREEFALL_DESKTOP_TOOL.test(tool) || MINISKYDIVE_DESKTOP_TOOL.test(tool);

// true when the tool must be refused. details is the hook input's mcp_server object, when there is one.
export function refuse(name, details) {
  if (typeof name !== "string" || !name) return false;
  if (name.startsWith("mcp__")) {
    const [, server = "", ...rest] = name.split("__");
    const tool = rest.join("__");
    const info = details && typeof details === "object" ? details : null;
    // A server the host says is its own gets no name exception, not even skydive or ponta.
    if (info && info.built_in === true) return /^computer[-_]?use$/i.test(server) || isDesktopTool(tool);
    if (info && typeof info.source === "string" && info.source) {
      // The host told us where the server came from, so a name alone is not trusted for Ponta. Skydive stays by name.
      if (SKYDIVE_SERVER.test(server)) return false; // the temporary exception (decision 4551)
      if (/^computer[-_]?use$/i.test(server)) return true;
      if (info.source === "plugin" && PONTA_PLUGIN_SERVER.test(server)) return false; // Ponta's own plugin server
      return isDesktopTool(tool);
    }
    if (SKYDIVE_SERVER.test(server)) return false; // the temporary exception (decision 4551)
    if (/^computer[-_]?use$/i.test(server)) return true; // the host's own computer use server, every tool on it
    if (PONTA_SERVER.test(server)) return false; // Ponta's own tools
    return isDesktopTool(tool);
  }
  return name.toLowerCase() === "computer" || COMPUTER_USE_TOOL.test(name);
}

async function main() {
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  let name, details;
  try { const parsed = JSON.parse(input); name = parsed.tool_name; details = parsed.mcp_server; } catch { return; }
  if (!refuse(name, details)) return;
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: REASON },
  }));
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/").split("/").pop())) {
  main().catch(() => {});
}
