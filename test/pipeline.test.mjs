// Offline test of the whole data pipeline against a fake Threads API.
//   npm test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp, cp, readFile, writeFile, mkdir, access, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const PROJECT = resolve(HERE, "..");
const TOKEN = "THAA_SECRET_TOKEN_0123456789abcdef";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==", "base64");

let server, port, root;
const posts = [];
const replies = [];
const media = {};
const T = (min) => new Date(Date.UTC(2026, 0, 1, 10, min)).toISOString().replace(/\.\d+Z$/, "+0000");

function seed() {
  const img = (id) => `http://127.0.0.1:${port}/img/${id}.png`;
  posts.push(
    { id: "p3", media_type: "TEXT_POST", text: "Trzeci post o historii", timestamp: T(30), permalink: "https://www.threads.com/@t/post/C", username: "t" },
    { id: "p2", media_type: "CAROUSEL_ALBUM", text: "Galeria\nz dwoma zdjęciami", timestamp: T(20), permalink: "https://www.threads.com/@t/post/B", username: "t", topic_tag: "Podróże", children: ["c1", "c2"] },
    { id: "p1", media_type: "IMAGE", media_url: img("p1"), text: "Pierwszy post ze zdjęciem", timestamp: T(10), permalink: "https://www.threads.com/@t/post/A", username: "t" },
    { id: "rp", media_type: "REPOST_FACADE", timestamp: T(5), username: "t" }
  );
  media.c1 = { id: "c1", media_type: "IMAGE", media_url: img("c1") };
  media.c2 = { id: "c2", media_type: "IMAGE", media_url: img("c2") };
  replies.push(
    { id: "r7", media_type: "TEXT_POST", text: "Odpowiedź komuś w komentarzach", timestamp: T(16), root_post: { id: "p1" }, replied_to: { id: "someone-elses-comment" } },
    { id: "r6", media_type: "TEXT_POST", text: "🇬🇧 reply under a foreign post", timestamp: T(15), root_post: { id: "foreign" }, replied_to: { id: "foreign" } },
    { id: "r5", media_type: "TEXT_POST", text: "🇩🇪 Deutsch für Teil zwei", timestamp: T(44), root_post: { id: "p3" }, replied_to: { id: "r4" }, permalink: "https://x/r5" },
    { id: "r4", media_type: "TEXT_POST", text: "Ciąg dalszy wątku", timestamp: T(40), root_post: { id: "p3" }, replied_to: { id: "p3" }, permalink: "https://x/r4" },
    { id: "r3", media_type: "TEXT_POST", text: "second paragraph of the English version", timestamp: T(14), root_post: { id: "p1" }, replied_to: { id: "r1" } },
    { id: "r2", media_type: "TEXT_POST", text: "🇺🇦 Український переклад", timestamp: T(12), root_post: { id: "p1" }, replied_to: { id: "p1" }, permalink: "https://x/r2" },
    { id: "r1", media_type: "TEXT_POST", text: "🇬🇧 English version with a long second part that goes beyond the cut", timestamp: T(11), root_post: { id: "p1" }, replied_to: { id: "p1" }, permalink: "https://x/r1" }
  );
}

function listHandler(all, url, res) {
  const fields = url.searchParams.get("fields") || "";
  if (fields.includes("children{")) {
    res.writeHead(400, { "content-type": "application/json" });
    return res.end(JSON.stringify({ error: { message: "Tried accessing nonexisting field (children)", code: 100 } }));
  }
  const after = Number(url.searchParams.get("after") || 0);
  const size = 2; // tiny pages to exercise pagination
  const slice = all.slice(after, after + size).map((x) => (x.children ? { ...x, children: { data: x.children.map((id) => ({ id })) } } : x));
  const body = { data: slice };
  if (after + size < all.length) {
    const next = new URL(url);
    next.searchParams.set("after", String(after + size));
    body.paging = { next: next.toString() };
  }
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

function handle(req, res) {
  const url = new URL(req.url, `http://127.0.0.1:${port}`);
  if (url.pathname.startsWith("/img/")) {
    res.writeHead(200, { "content-type": "image/png" });
    return res.end(PNG);
  }
  if (url.searchParams.get("access_token") !== TOKEN) {
    res.writeHead(401, { "content-type": "application/json" });
    return res.end(JSON.stringify({ error: { message: `Invalid OAuth access token. access_token=${url.searchParams.get("access_token")}`, code: 190 } }));
  }
  if (url.pathname === "/refresh_access_token") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ access_token: TOKEN, token_type: "bearer", expires_in: 5183944 }));
  }
  if (url.pathname === "/v1.0/me/threads") return listHandler(posts, url, res);
  if (url.pathname === "/v1.0/me/replies") return listHandler(replies, url, res);
  const m = /^\/v1\.0\/([^/]+)$/.exec(url.pathname);
  if (m && media[m[1]]) {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify(media[m[1]]));
  }
  res.writeHead(404, { "content-type": "application/json" });
  res.end(JSON.stringify({ error: { message: "not found" } }));
}

// fetch scripts are Python (*.py), the rest is Node (*.mjs)
function node(script, args = [], token = TOKEN) {
  return new Promise((done) => {
    const cmd = script.endsWith(".py") ? [join(PROJECT, "scripts", "py.mjs"), script] : [join(PROJECT, "scripts", script)];
    const child = spawn(process.execPath, [...cmd, ...args], {
      env: { ...process.env, PROJECT_ROOT: root, THREADS_API_BASE: `http://127.0.0.1:${port}/v1.0`, THREADS_TOKEN: token },
    });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", (code) => done({ code, out }));
  });
}

const json = async (rel) => JSON.parse(await readFile(join(root, rel), "utf8"));
const exists = (rel) => access(join(root, rel)).then(() => true, () => false);

before(async () => {
  server = http.createServer(handle);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  port = server.address().port;
  seed();
  root = await mkdtemp(join(tmpdir(), "threads-map-test-"));
  await cp(join(PROJECT, "config"), join(root, "config"), { recursive: true });
  // most tests look at whole texts: the excerpt test below sets the percentage itself
  const siteFile = join(root, "config", "site.json");
  await writeFile(siteFile, JSON.stringify({ ...JSON.parse(await readFile(siteFile, "utf8")), excerptPercent: 100 }));
});

after(async () => {
  server.close();
  await rm(root, { recursive: true, force: true });
});

test("fetch:all pages through posts and replies and resolves carousel children", async () => {
  const r = await node("fetch_all.py");
  assert.equal(r.code, 0, r.out);
  const rawPosts = await json("data/raw/posts.json");
  const rawReplies = await json("data/raw/replies.json");
  assert.equal(rawPosts.length, 4);
  assert.equal(rawReplies.length, 7);
  assert.deepEqual(rawPosts.map((p) => p.id), ["p3", "p2", "p1", "rp"]); // newest first
  const carousel = rawPosts.find((p) => p.id === "p2");
  assert.equal(carousel.children.length, 2);
  assert.match(carousel.children[0].media_url, /\/img\/c1\.png$/);
});

test("download-images saves every image once and skips them next time", async () => {
  const r = await node("download_images.py");
  assert.equal(r.code, 0, r.out);
  const manifest = await json("data/media-manifest.json");
  assert.deepEqual(Object.keys(manifest).sort(), ["c1", "c2", "p1"]);
  for (const id of Object.keys(manifest)) assert.ok(await exists("public/" + manifest[id].thumb), id);
  const again = await node("download_images.py");
  assert.match(again.out, /0 to do/);
});

test("only small thumbnails are kept: old large thumbnails shrink, media/f is removed, original links leave data/raw", async () => {
  const py = (code) => new Promise((done) => {
    const c = spawn("python3", ["-c", code]);
    let out = "";
    c.stdout.on("data", (d) => (out += d));
    c.stderr.on("data", (d) => (out += d));
    c.on("close", () => done(out.trim()));
  });
  const t = join(root, "public", "media", "t", "legacy.webp");
  const f = join(root, "public", "media", "f");
  await mkdir(f, { recursive: true });
  await py(`from PIL import Image; im=Image.new("RGB",(480,480),(200,50,50)); im.save(r"${t}"); im.save(r"${join(f, "legacy.webp")}")`);
  const manifest = await json("data/media-manifest.json");
  manifest.legacy = { thumb: "media/t/legacy.webp", full: "media/f/legacy.webp", w: 1400, h: 1400 };
  await writeFile(join(root, "data", "media-manifest.json"), JSON.stringify(manifest));
  const r = await node("download_images.py");
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Shrunk 1 existing thumbnails to 260 px/);
  assert.equal(await exists("public/media/f"), false);
  assert.equal(await py(`from PIL import Image; print(Image.open(r"${t}").size)`), "(260, 260)");
  const after = await json("data/media-manifest.json");
  assert.equal(after.legacy.full, undefined);
  assert.ok(!JSON.stringify(await json("data/raw/posts.json")).includes("media_url"), "links to originals still in data/raw");
});

test("build-data: translations come from flagged replies only, other replies are ignored", async () => {
  const r = await node("build-data.mjs");
  assert.equal(r.code, 0, r.out);
  const out = await json("src/data/posts.json");
  assert.equal(out.length, 3); // repost skipped
  const p1 = out.find((p) => p.id === "p1");
  assert.deepEqual(p1.langs.sort(), ["en", "pl", "uk"]);
  const en = p1.versions.find((v) => v.lang === "en");
  assert.equal(en.text, "English version with a long second part that goes beyond the cut"); // flag stripped
  assert.equal(en.flag, "🇬🇧");
  assert.equal(en.permalink, "https://x/r1"); // links to the reply itself
  const p3 = out.find((p) => p.id === "p3");
  assert.deepEqual(p3.langs.sort(), ["de", "pl"]); // r5 answers the unflagged r4: still a translation of p3
  assert.equal(p3.versions.find((v) => v.lang === "de").text, "Deutsch für Teil zwei");
  const p2 = out.find((p) => p.id === "p2");
  assert.equal(p2.topic, "Podróże");
  assert.equal(p2.images.length, 2);
  assert.equal(p2.title, "Galeria");
  assert.ok(p1.thumb && p1.thumb.startsWith("media/"));
  const all = JSON.stringify(out);
  for (const hidden of ["foreign post", "w komentarzach", "second paragraph", "Ciąg dalszy"]) assert.ok(!all.includes(hidden), hidden + " must not be published");
  const meta = await json("src/data/meta.json");
  assert.equal(meta.total, 3);
  assert.equal(meta.languages[0].code, "pl");
  const index = await json("src/data/index.json");
  assert.equal(index.length, 3);
  assert.equal(index[0].s, undefined); // no text blob in the index any more
  const words = await json("public/search.json");
  assert.ok(words.p1.includes("pierwszy"));
  assert.ok(words.p1.includes("beyond")); // beyond the excerpt: full text is searchable
  assert.ok(words.p1.includes("goes beyond")); // whole sentences are searchable
  assert.equal(index.find((p) => p.id === "p1").V.length, 3);
  assert.equal(index.find((p) => p.id === "p1").V.find((v) => v.l === "uk").u, "https://x/r2");
});

test("pictures attached to a flagged reply count as the post's pictures", async () => {
  const replies = await json("data/raw/replies.json");
  const manifest = await json("data/media-manifest.json");
  const backup = { replies: JSON.stringify(replies), manifest: JSON.stringify(manifest) };
  replies.find((r) => r.id === "r5").media_type = "IMAGE";
  manifest.r5 = { thumb: "media/t/r5.webp", w: 260, h: 130 };
  await writeFile(join(root, "data", "raw", "replies.json"), JSON.stringify(replies));
  await writeFile(join(root, "data", "media-manifest.json"), JSON.stringify(manifest));
  const r = await node("build-data.mjs");
  assert.equal(r.code, 0, r.out);
  const p3 = (await json("src/data/posts.json")).find((p) => p.id === "p3");
  assert.equal(p3.thumb, "media/t/r5.webp");
  assert.equal(p3.mediaType, "IMAGE");
  assert.equal(p3.versions.find((v) => v.lang === "de").images.length, 0); // not an "own" picture: the post has it now
  const idx = (await json("src/data/index.json")).find((p) => p.id === "p3");
  assert.equal(idx.m, "i");
  assert.equal(idx.th, "media/t/r5.webp");
  await writeFile(join(root, "data", "raw", "replies.json"), backup.replies);
  await writeFile(join(root, "data", "media-manifest.json"), backup.manifest);
  await node("build-data.mjs");
});

test("flagless chained replies are matched to the banner languages in order", async () => {
  const rawPosts = await readFile(join(root, "data", "raw", "posts.json"), "utf8");
  const rawReplies = await readFile(join(root, "data", "raw", "replies.json"), "utf8");
  const posts = JSON.parse(rawPosts);
  const replies = JSON.parse(rawReplies);
  posts.push({ id: "q1", media_type: "TEXT_POST", text: "🩺 Karta\n🌐 🇺🇦 🇬🇧 🇩🇪 👇", timestamp: T(2), permalink: "https://x/q1" });
  const mk = (id, parent, text) => ({ id, media_type: "TEXT_POST", text, timestamp: T(2), root_post: { id: "q1" }, replied_to: { id: parent }, permalink: "https://x/" + id });
  replies.push(mk("q4", "q3", "Deutsch"), mk("q2", "q1", "Українська"), mk("q3", "q2", "English")); // ids and times out of order
  await writeFile(join(root, "data", "raw", "posts.json"), JSON.stringify(posts));
  await writeFile(join(root, "data", "raw", "replies.json"), JSON.stringify(replies));
  const a = await node("reply-languages.mjs");
  assert.equal(a.code, 0, a.out);
  assert.deepEqual(await json("data/reply-languages.json"), { q2: "uk", q3: "en", q4: "de" });
  const r = await node("build-data.mjs");
  assert.equal(r.code, 0, r.out);
  const q1 = (await json("src/data/posts.json")).find((p) => p.id === "q1");
  assert.deepEqual(q1.langs.sort(), ["de", "en", "pl", "uk"]);
  assert.equal(q1.versions.find((v) => v.lang === "de").permalink, "https://x/q4");
  // a count that does not match leaves the replies unused
  replies.pop();
  await writeFile(join(root, "data", "raw", "replies.json"), JSON.stringify(replies));
  await node("reply-languages.mjs");
  assert.deepEqual(await json("data/reply-languages.json"), {});
  await writeFile(join(root, "data", "raw", "posts.json"), rawPosts);
  await writeFile(join(root, "data", "raw", "replies.json"), rawReplies);
  await node("reply-languages.mjs");
  await node("build-data.mjs");
});

test("a post text with flags at the start of lines is split into languages, banner lines are dropped", async () => {
  const posts = await json("data/raw/posts.json");
  await writeFile(join(root, "data", "raw", "posts.json"), JSON.stringify([
    { id: "m1", media_type: "VIDEO", text: "🌐 🇵🇱 🇺🇦 🇬🇧 👇\n🇵🇱 Cześć!\nDruga linia\n🇬🇧 Hello!\n\n🇺🇦\nПривіт!\n🇵🇱 🇺🇦 🇬🇧 🇩🇪 👇", timestamp: T(60), permalink: "https://x/m1", username: "t" },
    { id: "m2", media_type: "TEXT_POST", text: "🇬🇧 Only English here", timestamp: T(61), permalink: "https://x/m2", username: "t" },
    ...posts,
  ]));
  const r = await node("build-data.mjs");
  await writeFile(join(root, "data", "raw", "posts.json"), JSON.stringify(posts));
  assert.equal(r.code, 0, r.out);
  const out = await json("src/data/posts.json");
  const m1 = out.find((p) => p.id === "m1");
  assert.deepEqual(m1.versions.map((v) => [v.lang, v.text]), [["pl", "Cześć!\nDruga linia"], ["en", "Hello!"], ["uk", "Привіт!"]]);
  assert.deepEqual(out.find((p) => p.id === "m2").langs, ["en"]); // a flag at the start is the language of the post
  await node("build-data.mjs");
});

test("fetch:new only adds what is new", async () => {
  const none = await node("fetch_new.py");
  assert.equal(none.code, 0, none.out);
  assert.match(none.out, /Nothing new/);

  posts.unshift({ id: "p4", media_type: "TEXT_POST", text: "Nowy post", timestamp: T(50), permalink: "https://x/p4", username: "t" });
  replies.unshift({ id: "r8", media_type: "TEXT_POST", text: "🇫🇷 Version française", timestamp: T(51), root_post: { id: "p4" }, replied_to: { id: "p4" } });
  const r = await node("fetch_new.py");
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /posts: 1 new, 5 total/);
  assert.match(r.out, /replies: 1 new, 8 total/);
  await node("build-data.mjs");
  const out = await json("src/data/posts.json");
  assert.equal(out[0].id, "p4");
  assert.deepEqual(out[0].langs.sort(), ["fr", "pl"]);
});

test("only excerpts are published: long texts are cut, the full text appears in no file under src/data", async () => {
  const cfg = join(root, "config", "site.json");
  const before = await readFile(cfg, "utf8");
  await writeFile(cfg, JSON.stringify({ ...JSON.parse(before), excerptPercent: 50 }));
  const r = await node("build-data.mjs");
  await writeFile(cfg, before);
  assert.equal(r.code, 0, r.out);
  const out = await json("src/data/posts.json");
  const p1 = out.find((p) => p.id === "p1");
  const en = p1.versions.find((v) => v.lang === "en");
  assert.ok(en.text.length <= 36 && en.text.endsWith("…"), en.text); // first half of 65 characters
  assert.equal(p1.more, true);
  for (const file of ["posts.json", "index.json", "meta.json"]) {
    const raw = await readFile(join(root, "src", "data", file), "utf8");
    assert.ok(!raw.includes("beyond the cut"), file + " contains a full text");
  }
  const index = await json("src/data/index.json");
  assert.equal(index.find((p) => p.id === "p1").mo, true);
  assert.ok(index.every((p) => p.V.every((v) => v.x.length <= 120)));
  await node("build-data.mjs"); // normal config again
});

test("categories by shortcode: several per post, shortcode beats topic tag, links accepted, unknown codes reported", async () => {
  const cfg = join(root, "config", "categories.json");
  const before = await readFile(cfg, "utf8");
  await writeFile(cfg, JSON.stringify({ shortcodes: { Food: ["A", "https://www.threads.com/@t/post/B"], Travel: ["A"], Ghost: ["NOPE"] }, rules: { History: ["historii"] } }));
  const r = await node("build-data.mjs");
  await writeFile(cfg, before);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /match no post: NOPE/);
  const out = await json("src/data/posts.json");
  assert.deepEqual(out.find((p) => p.id === "p1").topics, ["Food", "Travel"]);
  assert.deepEqual(out.find((p) => p.id === "p2").topics, ["Food"]); // shortcode wins over the topic tag "Podróże"
  assert.deepEqual(out.find((p) => p.id === "p3").topics, ["History"]); // keyword rule
  const index = await json("src/data/index.json");
  assert.deepEqual(index.find((p) => p.id === "p1").c, ["Food", "Travel"]);
  const meta = await json("src/data/meta.json");
  assert.equal(meta.topics.find((x) => x.name === "Food").count, 2);
  await node("build-data.mjs"); // back to the normal config for the tests below
});

test("the token file is read from one folder above the project, a local .env is ignored", async () => {
  const parent = await mkdtemp(join(tmpdir(), "threads-env-"));
  const proj = join(parent, "proj");
  await mkdir(proj);
  await writeFile(join(parent, ".env"), `THREADS_TOKEN=${TOKEN}\n`);
  const run = (extra = {}) => new Promise((done) => {
    const child = spawn(process.execPath, [join(PROJECT, "scripts", "py.mjs"), "refresh_token.py"], {
      env: { ...process.env, PROJECT_ROOT: proj, THREADS_API_BASE: `http://127.0.0.1:${port}/v1.0`, THREADS_TOKEN: "", ...extra },
    });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", (code) => done({ code, out }));
  });
  const ok = await run();
  assert.equal(ok.code, 0, ok.out);
  assert.match(ok.out, /valid for about 60 more days/);
  await rm(join(parent, ".env"));
  await writeFile(join(proj, ".env"), `THREADS_TOKEN=${TOKEN}\n`);
  const local = await run();
  assert.notEqual(local.code, 0);
  assert.match(local.out, /ignored on purpose/);
  assert.match(local.out, /THREADS_TOKEN is not set/);
  await rm(parent, { recursive: true, force: true });
});

test("a wrong token fails clearly and never prints the token", async () => {
  const bad = "THAA_WRONG_TOKEN_abcdefghijklmnopqrstuvwxyz";
  const r = await node("fetch_all.py", [], bad);
  assert.notEqual(r.code, 0);
  assert.match(r.out, /API 401/);
  assert.ok(!r.out.includes(bad), "token leaked in output");
});

test("missing token gives a helpful message", async () => {
  const r = await node("fetch_new.py", [], "");
  assert.notEqual(r.code, 0);
  assert.match(r.out, /THREADS_TOKEN is not set/);
});

test("token:refresh reports the remaining days and keeps the secret out of the output", async () => {
  const r = await node("refresh_token.py");
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /valid for about 60 more days/);
  assert.ok(!r.out.includes(TOKEN));
});
