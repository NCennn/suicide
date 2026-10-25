// Tambalan whatsapp-web.js 1.34.7: kirim media (PDF laporan) gagal "Data passed to getter must include an id property".
// __x_id milik model MediaData ikut tersebar ke pesan keluar lalu menimpa id Msg (wwebjs/whatsapp-web.js#201922).
// shortcut: menambal node_modules saat postinstall (terlewat bila --ignore-scripts), hapus file ini + skrip postinstall setelah rilis npm memuat perbaikannya.
import { readFileSync, writeFileSync } from "node:fs";

const file = new URL("./node_modules/whatsapp-web.js/src/util/Injected/Utils.js", import.meta.url);
const anchor = "        // Bot's won't reply if canonicalUrl is set (linking)\n";
const fix = "        delete message.__x_id;\n";
const source = readFileSync(file, "utf8");

if (!source.includes(fix + anchor)) {
  if (!source.includes(anchor)) throw new Error("whatsapp-web.js changed: check whether the media-send patch is still needed");
  writeFileSync(file, source.replace(anchor, fix + anchor));
}
