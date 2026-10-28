// Buku Panduan Pengguna dari manual/content.mjs + tangkapan layar latihan (out/shots):
//   out/Buku-Panduan-Pengguna-Kalbu-v<versi>.pdf  (Chromium; daftar isi bernomor halaman lewat dua putaran render + outline PDF)
//   out/Buku-Panduan-Pengguna-Kalbu-v<versi>.docx (docx-js; daftar isi berupa field yang diperbarui Word saat dibuka)
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import * as docx from "docx";
import { DEMO_DIR, OUT } from "../lib.mjs";
import { chapters, meta } from "./content.mjs";

const WORK = join(OUT, "manual");
const IMG = join(WORK, "img");
const NAME = `Buku-Panduan-Pengguna-Kalbu-v${meta.version}`;
const PURPLE = "9916EF";
const git = (...args) => execFileSync("git", args, { cwd: DEMO_DIR, encoding: "utf8" }).trim();
const appVersion = `${git("rev-parse", "--short", "HEAD")} (${git("log", "-1", "--format=%cd", "--date=format:%d-%m-%Y")})`;

// Penomoran: bab, subbab (h), dan gambar per bab.
const toc = [];
chapters.forEach((chapter, c) => {
  chapter.num = c + 1;
  toc.push({ id: chapter.id, level: 1, label: `${chapter.num}`, title: chapter.title });
  let section = 0;
  let figure = 0;
  for (const block of chapter.blocks) {
    if (block.h) {
      block.num = `${chapter.num}.${++section}`;
      block.id = `${chapter.id}-${section}`;
      toc.push({ id: block.id, level: 2, label: block.num, title: block.h });
    }
    if (block.fig) block.num = `${chapter.num}.${++figure}`;
  }
});

const escape = (text) => String(text).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
const inline = (text) => escape(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
const runs = (text, options = {}) =>
  text.split(/\*\*(.+?)\*\*/).map((part, i) => new docx.TextRun({ text: part, bold: i % 2 === 1 || options.bold, ...options }));

/** Gambar beranotasi (penanda bernomor) 1600x900 JPEG; dipakai PDF dan DOCX. */
async function figures(browser) {
  await mkdir(IMG, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1600 / 1920 });
  for (const block of chapters.flatMap((chapter) => chapter.blocks).filter((block) => block.fig)) {
    const png = join(OUT, "shots", `${block.fig}.png`);
    const info = join(OUT, "shots", `${block.fig}.json`);
    if (!existsSync(png)) throw new Error(`[DEMO] tangkapan layar ${block.fig} belum ada; jalankan ./run.sh rehearse`);
    const { marks } = JSON.parse(await readFile(info, "utf8"));
    if ((block.marks ?? []).length !== marks.length) throw new Error(`[DEMO] ${block.fig}: ${marks.length} penanda direkam, ${(block.marks ?? []).length} label di content.mjs`);
    const boxes = marks
      .map((m, i) => {
        const left = Math.max(m.x - 8, 4);
        const top = Math.max(m.y - 8, 4);
        return `<div class="box" style="left:${left}px;top:${top}px;width:${m.width + 16}px;height:${m.height + 16}px"></div>
          <div class="badge" style="left:${Math.max(left - 22, 6)}px;top:${Math.max(top - 22, 6)}px">${i + 1}</div>`;
      })
      .join("");
    // Ditulis ke berkas lalu dibuka lewat file://: halaman setContent (about:blank) tidak boleh memuat gambar/font file://.
    const source = join(WORK, "annotate.html");
    await writeFile(
      source,
      `<html><head><style>
        @font-face{font-family:Poppins;font-weight:600;src:url("${pathToFileURL(join(DEMO_DIR, "..", "node_modules/@fontsource/poppins/files/poppins-latin-600-normal.woff2")).href}")}
        body{margin:0;width:1920px;height:1080px;position:relative;background:url("${pathToFileURL(png).href}") 0 0/1920px 1080px}
        .box{position:absolute;border:5px solid #9916EF;border-radius:14px;box-shadow:0 0 0 4px rgba(255,255,255,.85)}
        .badge{position:absolute;width:52px;height:52px;border-radius:50%;background:#9916EF;color:#fff;font:600 30px/52px Poppins;text-align:center;box-shadow:0 0 0 4px #fff,0 6px 14px rgba(0,0,0,.25)}
      </style></head><body>${boxes}</body></html>`
    );
    await page.goto(pathToFileURL(source).href, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    block.file = join(IMG, `${block.fig.replace("/", "-")}.jpg`);
    await page.screenshot({ path: block.file, type: "jpeg", quality: 84 });
  }
  await page.close();
}

function blockHtml(block) {
  if (block.h) return `<h2 id="${block.id}"><span class="num">${block.num}</span> ${escape(block.h)}</h2>`;
  if (block.p) return `<p>${inline(block.p)}</p>`;
  if (block.steps) return `<ol class="steps">${block.steps.map((step) => `<li>${inline(step)}</li>`).join("")}</ol>`;
  if (block.list) return `<ul>${block.list.map((item) => `<li>${inline(item)}</li>`).join("")}</ul>`;
  if (block.note) {
    const label = { info: "Catatan", penting: "Penting", privasi: "Privasi" }[block.note.tone];
    return `<aside class="note ${block.note.tone}"><p class="note-label">${label}</p><p class="note-title">${escape(block.note.title)}</p><p>${inline(block.note.text)}</p></aside>`;
  }
  if (block.flow) return `<div class="flow">${block.flow.map((stage, i) => `<span class="stage${i === 0 ? " start" : ""}">${escape(stage)}</span>`).join('<span class="arrow">→</span>')}</div>`;
  if (block.table) {
    const cols = block.table.widths.map((w) => `<col style="width:${w}%">`).join("");
    return `<table><colgroup>${cols}</colgroup><thead><tr>${block.table.head.map((cell) => `<th>${escape(cell)}</th>`).join("")}</tr></thead><tbody>${block.table.rows
      .map((row) => `<tr>${row.map((cell) => `<td>${inline(cell)}</td>`).join("")}</tr>`)
      .join("")}</tbody></table>`;
  }
  if (block.fig) {
    const legend = (block.marks ?? []).map((label, i) => `<span><b>${i + 1}</b>${escape(label)}</span>`).join("");
    return `<figure><img src="${pathToFileURL(block.file).href}" alt=""><figcaption><span class="fig-num">Gambar ${block.num}</span> ${escape(block.caption)}${legend ? `<span class="legend">${legend}</span>` : ""}</figcaption></figure>`;
  }
  throw new Error(`[DEMO] blok tidak dikenal: ${JSON.stringify(block).slice(0, 80)}`);
}

function html(pages = {}) {
  const css = readFileSync(join(DEMO_DIR, "manual", "manual.css"), "utf8").replaceAll("../../node_modules/", pathToFileURL(join(DEMO_DIR, "..", "node_modules")).href + "/");
  const cover = pathToFileURL(join(OUT, "shots", "02-dosen", "patient-report.png")).href;
  const tocHtml = toc
    .map((entry) => `<a class="toc-${entry.level}" href="#${entry.id}"><span class="toc-num">${entry.label}</span><span class="toc-title">${escape(entry.title)}</span><span class="toc-page">${pages[entry.id] ?? "00"}</span></a>`)
    .join("");
  const body = chapters
    .map(
      (chapter) => `<section class="chapter">
        <p class="eyebrow">Bab ${chapter.num}</p>
        <h1 id="${chapter.id}"><span class="num">${chapter.num}</span> ${escape(chapter.title)}</h1>
        <p class="lead">${inline(chapter.intro)}</p>
        ${chapter.can ? `<aside class="can"><p class="note-title">Yang dapat Anda lakukan sebagai ${escape(chapter.role)}</p><ul>${chapter.can.map((item) => `<li>${inline(item)}</li>`).join("")}</ul></aside>` : ""}
        ${chapter.blocks.map(blockHtml).join("\n")}
      </section>`
    )
    .join("\n");
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${escape(meta.title)} ${escape(meta.product)}</title><style>${css}</style></head><body>
    <section class="cover">
      <div class="brand"><span class="logo">K</span>${escape(meta.product)}</div>
      <div class="cover-text">
        <p class="eyebrow">Versi ${escape(meta.version)} · ${escape(meta.date)}</p>
        <div class="cover-title">${escape(meta.title)}</div>
        <p class="cover-sub">${escape(meta.subtitle)}</p>
        <p class="cover-roles">Pasien · Dosen · Psikolog Internal · Psikolog · Psikiater · Admin</p>
      </div>
      <div class="cover-shot"><img src="${cover}" alt=""></div>
      <p class="cover-note">Semua nama, nomor, dan data pada panduan ini fiktif. Hasil skrining bukan diagnosis.</p>
    </section>
    <section class="front">
      <h1 class="plain">Tentang panduan ini</h1>
      <p>Panduan ini menjelaskan cara memakai ${escape(meta.product)} untuk setiap peran: pasien, dosen, psikolog internal, psikolog, psikiater, dan admin. Bab 1 sampai 3 berlaku untuk semua pengguna; bab berikutnya dapat dibaca sesuai peran Anda.</p>
      <table class="meta"><tbody>
        <tr><th>Versi panduan</th><td>${escape(meta.version)} (${escape(meta.date)})</td></tr>
        <tr><th>Versi aplikasi</th><td>Commit ${escape(appVersion)}</td></tr>
        <tr><th>Video pendamping</th><td>Enam video demo, satu untuk setiap peran</td></tr>
      </tbody></table>
      <h2 class="plain">Cara membaca panduan</h2>
      <ul>
        <li>Teks <strong>tebal</strong> adalah nama tombol, menu, atau kolom persis seperti di aplikasi.</li>
        <li>Angka dalam lingkaran ungu pada gambar dijelaskan di keterangan gambar.</li>
        <li>Kotak <em>Penting</em> dan <em>Privasi</em> berisi hal yang perlu diperhatikan sebelum melanjutkan.</li>
      </ul>
      <aside class="note info"><p class="note-label">Catatan</p><p class="note-title">Data contoh</p><p>Gambar diambil dari aplikasi versi demo dengan data fiktif. Gambar kamera diburamkan, dan nomor kontak bantuan pada keterangan kuesioner disamarkan; nomor aslinya tercantum di aplikasi.</p></aside>
      <h1 class="plain toc-heading">Daftar isi</h1>
      <nav class="toc">${tocHtml}</nav>
    </section>
    ${body}
  </body></html>`;
}

/** Halaman tiap judul bab/subbab dari outline (bookmark) PDF. */
function outlinePages(pdf) {
  const script = `import json, sys
from pypdf import PdfReader
r = PdfReader(sys.argv[1]); out = []
def walk(items):
    for it in items:
        if isinstance(it, list): walk(it)
        else: out.append({"title": " ".join(it.title.split()), "page": r.get_destination_page_number(it) + 1})
walk(r.outline); print(json.dumps(out))`;
  const outline = JSON.parse(execFileSync("python3", ["-I", "-c", script, pdf], { encoding: "utf8" }));
  const pages = {};
  let from = 0;
  for (const entry of toc) {
    // Nomor bab disembunyikan di h1 (eyebrow "Bab N"), dan Chromium kadang menggandakan judul yang terpecah di batas halaman
    // ("1.51.5 Notifikasi WhatsApp Notifikasi WhatsApp"); cukup memuat judulnya, subbab harus diawali nomornya. Pencarian maju berurutan.
    const index = outline.findIndex((item, i) => i >= from && item.title.includes(entry.title) && (entry.level === 1 || item.title.startsWith(entry.label)));
    if (index < 0) throw new Error(`[DEMO] judul "${entry.label} ${entry.title}" tidak ditemukan di outline PDF`);
    pages[entry.id] = outline[index].page;
    from = index + 1;
  }
  return pages;
}

async function pdf(browser) {
  const page = await browser.newPage();
  const render = async (pages, file) => {
    const source = join(WORK, "manual.html");
    await writeFile(source, html(pages));
    await page.goto(pathToFileURL(source).href, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({ path: file, format: "A4", printBackground: true, preferCSSPageSize: true, outline: true, tagged: true });
  };
  const draft = join(WORK, "draft.pdf");
  await render({}, draft);
  const pages = outlinePages(draft);
  const file = join(OUT, `${NAME}.pdf`);
  await render(pages, file);
  // Daftar isi harus tetap sama setelah nomor diisi: panjangnya tidak boleh menggeser halaman.
  const check = outlinePages(file);
  for (const entry of toc) if (check[entry.id] !== pages[entry.id]) throw new Error(`[DEMO] nomor halaman bergeser: ${entry.title}`);
  const numbers = toc.map((entry) => pages[entry.id]);
  if (numbers.some((n, i) => i && n < numbers[i - 1])) throw new Error("[DEMO] nomor halaman daftar isi tidak urut");
  await page.close();
  return file;
}

// ---------- DOCX ----------
const { AlignmentType, BorderStyle, HeadingLevel, ImageRun, LevelFormat, Packer, PageBreak, PageNumber, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } = docx;
const CONTENT_WIDTH = 9638; // A4 210 mm - 2 x 20 mm, dalam DXA
const toneColor = { info: "2563EB", penting: "D97706", privasi: PURPLE };
const toneFill = { info: "EFF6FF", penting: "FFF7E6", privasi: "FBF4FF" };
const thin = { style: BorderStyle.SINGLE, size: 4, color: "E5E5E5" };
const borders = { top: thin, bottom: thin, left: thin, right: thin };

function boxTable(children, tone) {
  return new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [CONTENT_WIDTH],
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: CONTENT_WIDTH, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: toneFill[tone], color: "auto" },
            margins: { top: 140, bottom: 140, left: 220, right: 220 },
            borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, left: { style: BorderStyle.SINGLE, size: 24, color: toneColor[tone] } },
            children
          })
        ]
      })
    ]
  });
}

function docxBlocks(block, listId) {
  if (block.h) return [new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(`${block.num} ${block.h}`)] })];
  if (block.p) return [new Paragraph({ children: runs(block.p) })];
  if (block.steps) return block.steps.map((step) => new Paragraph({ numbering: { reference: "steps", level: 0, instance: listId }, children: runs(step) }));
  if (block.list) return block.list.map((item) => new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: runs(item) }));
  if (block.note) {
    const label = { info: "CATATAN", penting: "PENTING", privasi: "PRIVASI" }[block.note.tone];
    return [
      boxTable(
        [
          new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: label, bold: true, size: 16, color: toneColor[block.note.tone] })] }),
          new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: block.note.title, bold: true })] }),
          new Paragraph({ spacing: { after: 0 }, children: runs(block.note.text) })
        ],
        block.note.tone
      ),
      new Paragraph({ spacing: { after: 120 }, children: [] })
    ];
  }
  if (block.flow) return [new Paragraph({ alignment: AlignmentType.CENTER, children: block.flow.flatMap((stage, i) => [...(i ? [new TextRun({ text: "  →  ", color: PURPLE, bold: true })] : []), new TextRun({ text: stage, bold: true })]) })];
  if (block.table) {
    const widths = block.table.widths.map((w) => Math.round((w / 100) * CONTENT_WIDTH));
    widths[widths.length - 1] += CONTENT_WIDTH - widths.reduce((a, b) => a + b, 0);
    const cell = (content, i, head) =>
      new TableCell({
        width: { size: widths[i], type: WidthType.DXA },
        borders,
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
        ...(head ? { shading: { type: ShadingType.CLEAR, fill: "F3E5FD", color: "auto" } } : {}),
        children: [new Paragraph({ spacing: { after: 0 }, children: head ? [new TextRun({ text: content, bold: true, size: 20 })] : runs(content, { size: 20 }) })]
      });
    return [
      new Table({
        width: { size: CONTENT_WIDTH, type: WidthType.DXA },
        columnWidths: widths,
        rows: [new TableRow({ tableHeader: true, children: block.table.head.map((h, i) => cell(h, i, true)) }), ...block.table.rows.map((row) => new TableRow({ children: row.map((c, i) => cell(c, i, false)) }))]
      }),
      new Paragraph({ spacing: { after: 120 }, children: [] })
    ];
  }
  if (block.fig) {
    const legend = (block.marks ?? []).map((label, i) => `(${i + 1}) ${label}`).join("   ");
    return [
      new Paragraph({ keepNext: true, spacing: { before: 120, after: 60 }, children: [new ImageRun({ type: "jpg", data: readFileSync(block.file), transformation: { width: 620, height: 349 } })] }),
      new Paragraph({ style: "Caption", children: [new TextRun({ text: `Gambar ${block.num} `, bold: true, color: PURPLE }), new TextRun(block.caption), ...(legend ? [new TextRun({ text: `   ${legend}`, color: "6B6B6B" })] : [])] })
    ];
  }
  throw new Error("[DEMO] blok tidak dikenal");
}

async function word() {
  const coverPng = join(WORK, "cover.png");
  execFileSync("pdftoppm", ["-png", "-r", "110", "-f", "1", "-l", "1", "-singlefile", join(OUT, `${NAME}.pdf`), coverPng.replace(/\.png$/, "")]);
  let listId = 0;
  const footer = new docx.Footer({
    children: [
      new Paragraph({
        tabStops: [{ type: docx.TabStopType.RIGHT, position: CONTENT_WIDTH }],
        children: [
          new TextRun({ text: `${meta.title} ${meta.product}`, size: 16, color: "8A8A8A" }),
          new TextRun({ children: ["\tHalaman ", PageNumber.CURRENT, " dari ", PageNumber.TOTAL_PAGES], size: 16, color: "8A8A8A" })
        ]
      })
    ]
  });
  const body = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun("Tentang panduan ini")] }),
    new Paragraph({ children: runs(`Panduan ini menjelaskan cara memakai ${meta.product} untuk setiap peran: pasien, dosen, psikolog internal, psikolog, psikiater, dan admin. Bab 1 sampai 3 berlaku untuk semua pengguna; bab berikutnya dapat dibaca sesuai peran Anda.`) }),
    new Paragraph({ children: runs(`**Versi panduan:** ${meta.version} (${meta.date}). **Versi aplikasi:** commit ${appVersion}.`) }),
    new Paragraph({ children: runs("Teks **tebal** adalah nama tombol, menu, atau kolom persis seperti di aplikasi. Angka dalam kurung pada keterangan gambar menjelaskan penanda bernomor pada gambar.") }),
    new Paragraph({ children: runs("Gambar diambil dari aplikasi versi demo dengan data fiktif. Gambar kamera diburamkan, dan nomor kontak bantuan pada keterangan kuesioner disamarkan; nomor aslinya tercantum di aplikasi.") }),
    new Paragraph({ heading: HeadingLevel.TITLE, pageBreakBefore: true, children: [new TextRun("Daftar isi")] }),
    new docx.TableOfContents("Daftar isi", { hyperlink: true, headingStyleRange: "1-2" }),
    ...chapters.flatMap((chapter) => [
      new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [new TextRun(`${chapter.num} ${chapter.title}`)] }),
      new Paragraph({ children: runs(chapter.intro, { size: 24, color: "404040" }) }),
      ...(chapter.can
        ? [
            boxTable(
              [
                new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: `Yang dapat Anda lakukan sebagai ${chapter.role}`, bold: true, color: PURPLE })] }),
                ...chapter.can.map((item) => new Paragraph({ numbering: { reference: "bullets", level: 0 }, spacing: { after: 40 }, children: runs(item) }))
              ],
              "privasi"
            ),
            new Paragraph({ spacing: { after: 120 }, children: [] })
          ]
        : []),
      ...chapter.blocks.flatMap((block) => docxBlocks(block, block.steps ? ++listId : listId))
    ])
  ];
  const document = new docx.Document({
    creator: meta.product,
    title: `${meta.title} ${meta.product}`,
    description: meta.subtitle,
    features: { updateFields: true },
    styles: {
      default: { document: { run: { font: "Calibri", size: 22, color: "262626" }, paragraph: { spacing: { after: 140, line: 288 } } } },
      paragraphStyles: [
        { id: "Title", name: "Title", basedOn: "Normal", next: "Normal", run: { size: 40, bold: true, color: "44006E" }, paragraph: { spacing: { after: 240 } } },
        { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { size: 40, bold: true, color: "44006E" }, paragraph: { spacing: { after: 200 }, outlineLevel: 0 } },
        { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { size: 28, bold: true, color: PURPLE }, paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 1 } },
        { id: "Caption", name: "Caption", basedOn: "Normal", next: "Normal", run: { size: 18, color: "404040" }, paragraph: { spacing: { after: 220 } } }
      ]
    },
    numbering: {
      config: [
        { reference: "steps", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 440, hanging: 300 } } } }] },
        { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 440, hanging: 300 } } } }] }
      ]
    },
    sections: [
      {
        properties: { page: { margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
        children: [
          new Paragraph({
            children: [
              new ImageRun({
                type: "png",
                data: readFileSync(coverPng),
                transformation: { width: 794, height: 1123 },
                floating: { horizontalPosition: { relative: docx.HorizontalPositionRelativeFrom.PAGE, offset: 0 }, verticalPosition: { relative: docx.VerticalPositionRelativeFrom.PAGE, offset: 0 }, behindDocument: true }
              })
            ]
          })
        ]
      },
      { properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, footers: { default: footer }, children: body }
    ]
  });
  const file = join(OUT, `${NAME}.docx`);
  await writeFile(file, await Packer.toBuffer(document));
  return file;
}

await mkdir(WORK, { recursive: true });
const browser = await chromium.launch();
try {
  await figures(browser);
  const pdfFile = await pdf(browser);
  const docxFile = await word();
  const info = execFileSync("pdfinfo", [pdfFile], { encoding: "utf8" });
  const fonts = execFileSync("pdffonts", [pdfFile], { encoding: "utf8" });
  console.log(`[DEMO] ${NAME}.pdf: ${info.match(/Pages:\s+(\d+)/)[1]} halaman, ${info.match(/Page size:.*/)[0]}`);
  console.log(`[DEMO] font tertanam: ${[...new Set([...fonts.matchAll(/^\S+\+(\S+)/gm)].map((m) => m[1]))].join(", ")}`);
  console.log(`[DEMO] ${NAME}.docx dibuat (${docxFile})`);
} finally {
  await browser.close();
}
