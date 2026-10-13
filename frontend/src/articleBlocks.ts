// Format isi artikel: blok dipisah baris kosong. Blok biasa = paragraf ("- " = poin daftar, **tebal**).
// Blok khusus diawali "## Judul", "---" atau "::jenis argumen" (menu "/" di BlockEditor.vue). Dirender tanpa v-html.

export type Inline = { text: string; bold: boolean }[];
export type Content = { kind: "p"; parts: Inline } | { kind: "ul"; items: Inline[] };
export type CardTone = "primary" | "info";

export type Block =
  | { type: "heading"; title: string }
  | { type: "divider" }
  | { type: "text" | "lead" | "note"; content: Content[] }
  | { type: "video"; videoId: string; title: string }
  | { type: "box" | "step"; icon: string; title: string; content: Content[] }
  | { type: "card"; tone: CardTone; title: string; content: Content[] }
  | { type: "closing"; title: string; content: Content[] };

export function parseInline(line: string): Inline {
  return line
    .split(/\*\*(.+?)\*\*/)
    .map((text, index) => ({ text, bold: index % 2 === 1 }))
    .filter((part) => part.text);
}

function parseContent(lines: string[]): Content[] {
  const content: Content[] = [];
  for (const line of lines) {
    if (line.startsWith("- ")) {
      const last = content[content.length - 1];
      const item = parseInline(line.slice(2));
      if (last?.kind === "ul") last.items.push(item);
      else content.push({ kind: "ul", items: [item] });
    } else {
      content.push({ kind: "p", parts: parseInline(line) });
    }
  }
  return content;
}

export function youtubeId(value: string) {
  const match = value.match(/^(?:https:\/\/(?:www\.)?(?:youtube\.com\/(?:embed\/|watch\?v=)|youtu\.be\/))?([\w-]{11})(?:[?&#].*)?$/);
  return match?.[1] ?? null;
}

function splitFirst(value: string) {
  const [first = "", ...rest] = value.split(/\s+/);
  return [first, rest.join(" ")] as const;
}

function parseBlock(raw: string): Block {
  const [head, ...rest] = raw.split("\n").map((line) => line.trim());
  if (head.startsWith("## ")) return { type: "heading", title: head.slice(3).trim() };
  if (head === "---" && !rest.length) return { type: "divider" };
  const directive = head.match(/^::(\w+)\s*(.*)$/);
  const [type, args] = directive ? [directive[1], directive[2]] : ["", ""];
  const content = parseContent(rest);
  if (type === "lead" || type === "note") return { type, content };
  if (type === "closing") return { type, title: args, content };
  if (type === "box" || type === "step") {
    const [icon, title] = splitFirst(args);
    return { type, icon, title, content };
  }
  if (type === "card") {
    const [tone, title] = splitFirst(args);
    return { type, tone: tone === "info" ? "info" : "primary", title, content };
  }
  if (type === "video") {
    const [url, title] = splitFirst(args);
    const videoId = youtubeId(url);
    if (videoId) return { type, videoId, title: title || "Video" };
  }
  return { type: "text", content: parseContent([head, ...rest]) };
}

function rawBlocks(body: string) {
  return body
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((raw) => raw.trim())
    .filter(Boolean)
    .flatMap((raw) => {
      const [head, ...rest] = raw.split("\n");
      return head.startsWith("## ") && rest.length ? [head, rest.join("\n")] : [raw];
    });
}

export function parseArticle(body: string): Block[] {
  return rawBlocks(body).map(parseBlock);
}

// Model editor visual: satu objek per blok, disimpan kembali sebagai teks format blok.
export type EditType = "text" | "heading" | "lead" | "note" | "divider" | "video" | "box" | "step" | "card" | "closing";
export type EditBlock = { id: number; type: EditType; icon: string; tone: CardTone; title: string; text: string; url: string };

let nextId = 1;
export function newBlock(fields: Partial<Omit<EditBlock, "id">> = {}): EditBlock {
  return { id: nextId++, type: "text", icon: "dot", tone: "primary", title: "", text: "", url: "", ...fields };
}

export function toEditBlocks(body: string): EditBlock[] {
  return rawBlocks(body).map((raw) => {
    const [head, ...lines] = raw.split("\n").map((line) => line.trim());
    const text = lines.join("\n");
    if (head.startsWith("## ") && !lines.length) return newBlock({ type: "heading", title: head.slice(3).trim() });
    if (head === "---" && !lines.length) return newBlock({ type: "divider" });
    const [, type = "", args = ""] = head.match(/^::(\w+)\s*(.*)$/) ?? [];
    const [first, others] = splitFirst(args);
    if (type === "lead" || type === "note") return newBlock({ type, text });
    if (type === "closing") return newBlock({ type, title: args, text });
    if (type === "box" || type === "step") return newBlock({ type, icon: first, title: others, text });
    if (type === "card") return newBlock({ type, tone: first === "info" ? "info" : "primary", title: others, text });
    if (type === "video" && !lines.length) return newBlock({ type, url: first, title: others });
    return newBlock({ text: raw });
  });
}

/** Satu blok → teks tersimpan. Baris kosong di dalam blok dibuang karena baris kosong memisahkan blok. */
export function blockSource(block: EditBlock) {
  const title = block.title.replace(/\s+/g, " ").trim();
  const text = block.text.replace(/\n\s*\n/g, "\n").trim();
  const withText = (head: string) => (text ? `${head}\n${text}` : head);
  switch (block.type) {
    case "text": return text;
    case "heading": return title ? `## ${title}` : "";
    case "divider": return "---";
    case "lead":
    case "note": return withText(`::${block.type}`);
    case "closing": return withText(`::closing ${title}`.trim());
    case "box":
    case "step": return withText(`::${block.type} ${block.icon} ${title}`.trim());
    case "card": return withText(`::card ${block.tone} ${title}`.trim());
    case "video": return block.url.trim() ? `::video ${block.url.trim()} ${title}`.trim() : "";
  }
}

export function toBody(blocks: EditBlock[]) {
  return blocks.map(blockSource).filter(Boolean).join("\n\n");
}

// Pilihan menu "/" di editor: kata kunci → jenis blok baru.
export const ARTICLE_BLOCKS: { key: string; label: string; description: string; block: Partial<EditBlock> }[] = [
  { key: "text", label: "Paragraf", description: "Teks biasa", block: { type: "text" } },
  { key: "heading", label: "Heading", description: "Judul bagian", block: { type: "heading" } },
  { key: "lead", label: "Paragraf pembuka", description: "Teks pembuka berukuran besar", block: { type: "lead" } },
  { key: "callout", label: "Callout", description: "Kotak sorotan", block: { type: "note" } },
  { key: "divider", label: "Divider", description: "Garis pemisah", block: { type: "divider" } },
  { key: "list", label: "Daftar poin", description: "Daftar berbutir", block: { type: "text", text: "- " } },
  { key: "box", label: "Kotak berikon", description: "Kotak abu-abu dengan judul", block: { type: "box", icon: "dot" } },
  { key: "step", label: "Langkah berikon", description: "Ikon bulat dengan judul", block: { type: "step", icon: "heart" } },
  { key: "card", label: "Kartu", description: "Kartu berjudul ungu", block: { type: "card", tone: "primary" } },
  { key: "card-info", label: "Kartu info", description: "Kartu berjudul biru", block: { type: "card", tone: "info" } },
  { key: "video", label: "Video YouTube", description: "Sematkan video YouTube", block: { type: "video" } },
  { key: "closing", label: "Penutup", description: "Kotak penutup di tengah", block: { type: "closing" } }
];

export function filterBlocks(query: string) {
  const q = query.toLowerCase();
  return ARTICLE_BLOCKS.filter((option) => option.key.includes(q) || option.label.toLowerCase().includes(q));
}
