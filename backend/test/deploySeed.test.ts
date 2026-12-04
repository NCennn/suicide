import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const deploy = fileURLToPath(new URL("../../deploy.sh", import.meta.url));
for (const failSeed of [false, true]) {
  it(`seeds the team after migrations and ${failSeed ? "stops on failure" : "continues deployment"}`, () => {
    const folder = mkdtempSync(path.join(tmpdir(), "kalbu-deploy-test-"));
    const log = path.join(folder, "commands");
    writeFileSync(path.join(folder, "docker"), `#!/bin/sh\nprintf '%s\\n' "$*" >> "$DEPLOY_TEST_LOG"\nif [ "$DEPLOY_TEST_FAIL_SEED" = "true" ] && [ "$*" = "compose run --rm api npm run db:seed:accounts:deploy" ]; then exit 12; fi\n`, { mode: 0o700 });
    const run = () => execFileSync("bash", [deploy], {
      env: { ...process.env, PATH: `${folder}:${process.env.PATH}`, DEPLOY_TEST_LOG: log, DEPLOY_TEST_FAIL_SEED: String(failSeed) },
      stdio: "pipe"
    });
    try {
      if (failSeed) expect(run).toThrow();
      else run();
      const commands = readFileSync(log, "utf8").trim().split("\n");
      const expected = ["compose build", "compose run --rm api npm run db:migrate", "compose run --rm api npm run db:seed:accounts:deploy"];
      if (!failSeed) expected.push("compose up -d --wait", "image prune -f");
      expect(commands).toEqual(expected);
      expect(commands.some((command) => command.includes("db:seed:demo") || command.endsWith("npm run db:seed"))).toBe(false);
    } finally { rmSync(folder, { recursive: true, force: true }); }
  });
}
