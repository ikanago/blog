import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

test("tag pages list published posts once, in update order", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "blog-tags-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, "posts"));
  for (const file of ["style.css", "variables.css"]) {
    writeFileSync(join(cwd, file), "");
  }

  function post(slug, updatedAt, tags, status = "published") {
    const data = JSON.stringify({ slug, updatedAt, tags, status });
    writeFileSync(join(cwd, "posts", `${slug}.md`), `---\n${data}\n---\n`);
  }
  post("first", "2020", ["C", "C"]);
  post("second", "2021", ["C", "C/C++ & 日本語"]);
  post("hidden", "2022", ["C", "draft-only"], "draft");
  post("other", "2023", []);

  const build = fileURLToPath(new URL("./build.ts", import.meta.url));
  execFileSync(
    process.execPath,
    ["--import", import.meta.resolve("tsx"), build],
    { cwd },
  );
  const page = (slug) =>
    readFileSync(join(cwd, "dist", slug, "index.html"), "utf8");
  assert.match(page(""), /href="\/tags"/);
  const tags = page("tags");
  assert.match(tags, /href="\/tags\/C">#C \(2\)/);
  assert.doesNotMatch(tags, /draft-only/);
  assert.match(page("second"), /href="\/tags\/C">#C</);
  const special = tags.match(/href="(\/tags\/[^/"]+)">#C\/C\+\+ &amp; 日本語/);
  assert.ok(special);
  assert.match(page(special[1]), /href="\/second"/);
  const links = [...page("tags/C").matchAll(/href="([^"]+)" class="article"/g)];
  assert.deepEqual(
    links.map((link) => link[1]),
    ["/second", "/first"],
  );
});
