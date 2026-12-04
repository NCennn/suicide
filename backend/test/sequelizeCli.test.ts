import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const require = createRequire(import.meta.url);
const backend = fileURLToPath(new URL("../", import.meta.url));

it("loads CommonJS options for every database script inside the ESM package", () => {
  const options = require("../.sequelizerc.cjs");
  const { scripts } = require("../package.json") as { scripts: Record<string, string> };
  const cli = require.resolve("sequelize-cli/lib/sequelize");
  for (const name of ["db:migrate", "db:migrate:undo", "db:seed", "db:seed:undo", "db:seed:accounts", "db:seed:accounts:deploy"]) {
    const [executable, ...args] = scripts[name].split(" ");
    if (name === "db:seed:accounts") {
      expect(executable).toBe("node");
      expect(args.shift()).toBe("--env-file=.env.care-team");
      expect(path.resolve(backend, args.shift()!)).toBe(cli);
    } else expect(executable).toBe("sequelize-cli");
    expect(args.slice(-2)).toEqual(["--options-path", ".sequelizerc.cjs"]);
    // --help exercises CLI options loading without connecting to or changing the database.
    expect(execFileSync(process.execPath, [cli, ...args, "--help"], { cwd: backend, encoding: "utf8" })).toContain("--migrations-path");
  }
  expect(options.config).toBe(path.resolve(backend, "config/sequelize.cjs"));
  expect(options["migrations-path"]).toBe(path.resolve(backend, "migrations"));
  expect(options["seeders-path"]).toBe(path.resolve(backend, "seeders"));
});
