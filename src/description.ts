import { visible } from "./visible.ts";

/**
 * GitHub delivers the description as finished HTML. It is foreign text all the same, so nothing of it is copied:
 * this builds new HTML from the texts and from the few elements below, without their attributes.
 */
const ALLOWED = new Set("p br hr strong b em i del s code pre kbd sub sup blockquote ul ol li h3 h4 table thead tbody tr th td details summary".split(" "));
const RENAMED: Record<string, string> = { h1: "h3", h2: "h3", h5: "h4", h6: "h4" };
const EMPTY = new Set(["br", "hr"]);
/** Elements whose content is not text for readers. */
const SKIPPED = new Set("script style template svg math title head iframe object noscript textarea".split(" "));

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (text: string): string =>
  text.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(\w{2,5}));/gi, (all, hex?: string, decimal?: string, name?: string) => {
    if (name) return NAMED[name] ?? all;
    const code = hex ? parseInt(hex, 16) : Number(decimal);
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escape = (text: string): string => text.replace(/[&<>"']/g, (c) => ENTITIES[c]!);
/** Line breaks and tabs are harmless here, everything else becomes visible. */
const textOf = (raw: string): string => escape(decode(raw).replace(/\r\n?/g, "\n").split("\n").map((l) => visible(l.replaceAll("\t", "    "))).join("\n"));

const attribute = (tag: string, name: string): string | null => {
  for (const [, key, double, single] of tag.matchAll(/([^\s"'=<>/]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) if (key!.toLowerCase() === name) return decode(double ?? single ?? "");
  return null;
};

/** Only addresses on the web, and none that lead into this page. */
function address(href: string | null): string | null {
  if (!href || href.startsWith("#")) return null;
  const url = URL.parse(href, "https://github.com");
  return url && (url.protocol === "https:" || url.protocol === "http:") ? escape(url.href) : null;
}

export function safeHtml(html: string): string {
  const out: string[] = [];
  const open: string[] = [];
  let skipping: string | null = null;
  for (const [part] of html.matchAll(/<!--[\s\S]*?(?:-->|$)|<\/?[a-z](?:[^"'<>]|"[^"]*"|'[^']*')*>|[^<]+|</gi)) {
    const tag = /^<(\/?)([a-z][\w-]*)/i.exec(part);
    if (!tag) {
      if (!skipping && !part.startsWith("<!--")) out.push(textOf(part));
      continue;
    }
    const closing = tag[1] === "/";
    const original = tag[2]!.toLowerCase();
    if (skipping) {
      if (closing && original === skipping) skipping = null;
      continue;
    }
    if (SKIPPED.has(original)) {
      if (!closing) skipping = original;
      continue;
    }
    const name = RENAMED[original] ?? original;
    if (closing) {
      const at = open.lastIndexOf(name);
      if (at >= 0) for (const n of open.splice(at).reverse()) out.push(`</${n}>`);
    } else if (name === "img") out.push(`<small>[image${attribute(part, "alt") ? `: ${escape(visible(attribute(part, "alt")!))}` : ""}]</small>`);
    else if (name === "video") out.push("<small>[video]</small>");
    else if (name === "input") out.push(/\schecked\b/i.test(part) ? "☑ " : "☐ ");
    else if (name === "a") {
      const href = address(attribute(part, "href"));
      if (href && !open.includes("a")) {
        out.push(`<a href="${href}" target="_blank" rel="noreferrer">`);
        open.push("a");
      }
    } else if (ALLOWED.has(name)) {
      out.push(`<${name}>`);
      if (!EMPTY.has(name)) open.push(name);
    }
  }
  return [...out, ...open.reverse().map((n) => `</${n}>`)].join("").trim();
}
