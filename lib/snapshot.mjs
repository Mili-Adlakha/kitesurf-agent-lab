// Turns the accessibility tree into a compact, numbered outline an LLM can read and act on.
// Refs are backend DOM node ids, so the agent can say "click 412" and we can find the element.
import { cdpOf } from "./browser.mjs";

const INTERACTIVE = new Set([
  "link", "button", "textbox", "searchbox", "combobox", "checkbox", "radio", "menuitem",
  "menuitemcheckbox", "menuitemradio", "tab", "option", "switch", "slider", "spinbutton", "listbox",
]);
const STRUCTURE = new Set(["heading", "img", "image", "navigation", "main", "form", "dialog", "alert"]);
const TEXT = new Set(["StaticText", "text"]);

const val = (p) => (p && p.value !== undefined ? String(p.value) : "");
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

export async function snapshot(page, { maxLines = 400, maxText = 100 } = {}) {
  const cdp = await cdpOf(page);
  await cdp.send("Accessibility.enable").catch(() => {});
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const byId = new Map(nodes.map((n) => [n.nodeId, n]));
  const root = nodes.find((n) => !n.parentId) ?? nodes[0];

  const lines = [];
  const refs = new Map();
  let lastText = "";

  const walk = (node, depth) => {
    if (!node || lines.length >= maxLines) return;
    const role = val(node.role);
    const name = val(node.name).replace(/\s+/g, " ").trim();
    let childDepth = depth;
    if (!node.ignored) {
      const pad = "  ".repeat(Math.min(depth, 6));
      const ref = node.backendDOMNodeId;
      if (INTERACTIVE.has(role) && ref) {
        const value = val(node.value);
        const disabled = node.properties?.some((p) => p.name === "disabled" && p.value?.value === true);
        lines.push(`${pad}[${ref}] ${role} "${clip(name, maxText)}"${value ? ` value="${clip(value, 40)}"` : ""}${disabled ? " (disabled)" : ""}`);
        refs.set(ref, { role, name });
        lastText = name;
        childDepth++;
        // A link or button's own text is already in its name.
        if (role === "link" || role === "button") return;
      } else if (STRUCTURE.has(role) && (name || role === "main" || role === "form")) {
        const level = node.properties?.find((p) => p.name === "level")?.value?.value;
        lines.push(`${pad}${role}${level ? ` h${level}` : ""}${name ? ` "${clip(name, maxText)}"` : ""}`);
        lastText = name;
        childDepth++;
        if (role === "heading" || role === "img" || role === "image") return;
      } else if (TEXT.has(role) && name && name !== lastText) {
        lines.push(`${pad}${clip(name, maxText)}`);
        lastText = name;
        return;
      }
    }
    for (const id of node.childIds ?? []) walk(byId.get(id), childDepth);
  };
  walk(root, 0);

  const text = lines.join("\n");
  return {
    text,
    refs,
    stats: {
      axNodes: nodes.length,
      lines: lines.length,
      interactive: refs.size,
      truncated: lines.length >= maxLines,
    },
  };
}

export const tokens = (s) => Math.ceil((s?.length ?? 0) / 4);

// Real input events at the element's centre, so the page sees a genuine click.
export async function clickRef(page, ref) {
  const cdp = await cdpOf(page);
  await cdp.send("DOM.scrollIntoViewIfNeeded", { backendNodeId: ref }).catch(() => {});
  try {
    const { quads } = await cdp.send("DOM.getContentQuads", { backendNodeId: ref });
    const q = quads?.[0];
    if (!q) throw new Error("no box");
    const x = (q[0] + q[2] + q[4] + q[6]) / 4;
    const y = (q[1] + q[3] + q[5] + q[7]) / 4;
    for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) {
      await cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
    }
  } catch {
    const { object } = await cdp.send("DOM.resolveNode", { backendNodeId: ref });
    await cdp.send("Runtime.callFunctionOn", {
      objectId: object.objectId,
      functionDeclaration: "function () { this.click(); }",
    });
  }
}

export async function typeRef(page, ref, text, { submit = false } = {}) {
  const cdp = await cdpOf(page);
  await cdp.send("DOM.focus", { backendNodeId: ref });
  await cdp.send("Input.insertText", { text });
  if (submit) {
    const key = { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" };
    await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", ...key });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...key });
  }
}
