import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const data = "public/shift-sprint/rounds.jsonl";
const path = resolve(root, data);
const firstDate = Date.UTC(2026, 11, 7);
const perDay = 101;
const total = 10 * perDay;
const assets = [
  "CNC mill",
  "Tool cart",
  "Air compressor",
  "Belt conveyor",
  "Coolant pump",
  "Test bench",
  "Measuring station",
  "Dust collector",
  "Parts trolley",
  "Packing station",
  "Label printer",
  "Lift table",
];
const zones = [
  "North bay",
  "East bay",
  "Main floor",
  "Annex",
  "Tool room",
  "West bay",
];
const titles = [
  "Opening shift",
  "Tool-room handoff",
  "Midshift dispatch",
  "Assembly rush",
  "Queue recovery",
  "Afternoon relay",
  "Changeover",
  "Closing checks",
  "Night rounds",
  "Final handoff",
];

function scenario(number) {
  let seed = Math.imul(number, 0x9e3779b1) >>> 0;
  function draw(limit) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) % limit;
  }
  const pack = Math.floor((number - 1) / perDay);
  const order = [...assets];
  const jobs = [];
  const slacks = new Set();
  for (let i = 0; i < 3; i++) {
    const asset = order.splice(draw(order.length), 1)[0];
    const check = 3 + draw(17);
    const walk = 1 + draw(6);
    let slack = draw(10 + pack);
    while (slacks.has(slack)) slack = (slack + 1) % (10 + pack);
    slacks.add(slack);
    jobs.push({
      asset,
      zone: zones[draw(zones.length)],
      due: check + walk + slack,
      check,
      walk,
    });
  }
  return { number, pack: titles[pack], jobs };
}

function git(...args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
}
function readDeck() {
  if (!existsSync(path)) return [];
  const lines = readFileSync(path, "utf8").trim();
  return lines ? lines.split("\n").map((line) => JSON.parse(line)) : [];
}
function verify() {
  const current = readDeck();
  if (current.length > total) throw Error("Deck exceeds the ten-pack limit.");
  const puzzles = new Set();
  for (let i = 1; i <= total; i++) {
    const expected = scenario(i);
    const slack = expected.jobs.map((j) => j.due - j.walk - j.check);
    if (new Set(slack).size !== 3 || Math.min(...slack) < 0)
      throw Error("Ambiguous puzzle " + i);
    const signature = JSON.stringify(expected.jobs);
    if (puzzles.has(signature)) throw Error("Duplicate puzzle " + i);
    puzzles.add(signature);
    if (
      i <= current.length &&
      JSON.stringify(current[i - 1]) !== JSON.stringify(expected)
    )
      throw Error("Unexpected content at puzzle " + i);
  }
  return current.length;
}

const count = verify();
if (process.argv[2] === "--check") {
  console.log(
    count +
      " published rounds verified; all 1,010 puzzle definitions are distinct and solvable.",
  );
} else if (process.argv[2] === "--release") {
  const iso = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
  const day =
    Math.floor((Date.parse(iso + "T00:00:00Z") - firstDate) / 86400000) + 1;
  if (!Number.isInteger(day) || day < 1 || day > 10)
    throw Error("Release window is 7–16 December 2026 (India time).");
  if (git("status", "--porcelain"))
    throw Error("Start from a clean checkout before releasing a pack.");
  const goal = day * perDay;
  mkdirSync(dirname(path), { recursive: true });
  for (let i = count + 1; i <= goal; i++) {
    const round = scenario(i);
    writeFileSync(path, JSON.stringify(round) + "\n", { flag: "a" });
    git("add", "--", data);
    git(
      "commit",
      "--only",
      "-m",
      "Add Shift Sprint round " +
        String(i).padStart(4, "0") +
        " · " +
        round.pack,
      "--",
      data,
    );
  }
  console.log(verify() + " rounds in the deck.");
} else {
  throw Error(
    "Use --check to verify the deck or --release to commit all rounds due today.",
  );
}
