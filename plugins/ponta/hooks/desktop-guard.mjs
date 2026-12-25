// Ponta desktop guard for Claude Code (desk task 6350, decision 4551, review round 1 finding 1).
// A PreToolUse hook: it refuses the host's own computer use tools and the desktop tools named like Click-Tool, so Windows desktop
// work goes through Ponta Screen. Skydive's tools stay allowed until the comparison in desk task 6304.
// Ordinary file, browser, API and Ponta tools never reach a refusal. Anything it cannot read is let through (fail open),
// so a broken hook never stops the user's other work. Stop and the host's own permissions are unchanged.
// The two patterns equal COMPUTER_USE_TOOL and DASH_DESKTOP_TOOL in worker\src\custom.ts
// (worker\test\desktop-guard-check.mjs checks that they match).
export const COMPUTER_USE_TOOL = /^(?:computer[-_]?use(?:[-_](?:preview|\d{8}))?|computer_\d{8}|mcp__computer[-_]use__computer)$/i;
export const DASH_DESKTOP_TOOL = /^(?:app|launch|state|snapshot|screenshot|clipboard|click|type|resize|switch|scroll|drag|move|shortcut|key|multiselect|multiedit)-tool$/i;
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

// true when the tool must be refused.
export function refuse(name) {
  if (typeof name !== "string" || !name) return false;
  if (name.startsWith("mcp__")) {
    const [, server = "", ...rest] = name.split("__");
    const tool = rest.join("__");
    if (SKYDIVE_SERVER.test(server)) return false; // the temporary exception (decision 4551)
    if (/^computer[-_]?use$/i.test(server)) return true; // the host's own computer use server, every tool on it
    if (PONTA_SERVER.test(server)) return false; // Ponta's own tools
    return COMPUTER_USE_TOOL.test(tool) || DASH_DESKTOP_TOOL.test(tool) || PLAIN_DESKTOP_TOOL.test(tool);
  }
  return name.toLowerCase() === "computer" || COMPUTER_USE_TOOL.test(name);
}

async function main() {
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  let name;
  try { name = JSON.parse(input).tool_name; } catch { return; }
  if (!refuse(name)) return;
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: REASON },
  }));
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/").split("/").pop())) {
  main().catch(() => {});
}
