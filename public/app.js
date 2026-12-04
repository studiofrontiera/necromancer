import { parse, resurrect, runResurrected, skeleton, human } from "./lib/necro.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const SAMPLES = [
  { id: "payroll", title: "PAYROLL", what: "overtime + tax brackets" },
  { id: "loan", title: "LOAN", what: "amortization schedule" },
  { id: "invoice", title: "INVOICE", what: "discounts + 19% IVA" },
  { id: "bank", title: "BANK", what: "overdraft fees" },
  { id: "own", title: "YOUR CODE", what: "paste any COBOL" },
];
const OWN = `      * PASTE YOUR COBOL HERE (fixed or free format)
       IDENTIFICATION DIVISION.
       PROGRAM-ID. HELLO.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-NAME     PIC X(12).
       PROCEDURE DIVISION.
           ACCEPT WS-NAME.
           DISPLAY "IT LIVES, " WS-NAME.
           STOP RUN.
`;
let golden = null, current = "payroll", last = null;

async function loadGolden() { try { golden = await fetch("samples/golden.json").then((r) => r.json()); } catch { golden = null; } }
async function pick(id) {
  current = id;
  document.querySelectorAll(".grave").forEach((g) => g.classList.toggle("on", g.dataset.id === id));
  $("src").value = id === "own" ? OWN : await fetch(`samples/${id}.cbl`).then((r) => r.text());
}

function renderGraves() {
  $("graves").innerHTML = SAMPLES.map((s) => `<div class="grave" data-id="${s.id}"><div class="rip">R.I.P.</div><b>${s.title}</b><small>${s.what}</small><div class="ln">${s.id === "own" ? "+" : ".cbl"}</div></div>`).join("");
  document.querySelectorAll(".grave").forEach((g) => (g.onclick = () => pick(g.dataset.id)));
}

// ---------- raise ----------
function raise() {
  $("err").style.display = "none";
  let program, res, sk;
  try {
    program = parse($("src").value);
    res = resurrect(program);
    sk = skeleton(program);
  } catch (e) {
    $("err").innerHTML = `☠ The dead resist: ${esc(e.message)}`;
    $("err").style.display = "block";
    return;
  }
  last = { program, res, sk };
  $("flash").classList.remove("go"); void $("flash").offsetWidth; $("flash").classList.add("go");
  const steps = [["autopsy", renderAutopsy], ["skeleton", renderSkeleton], ["living", renderCode], ["proof", renderProof]];
  if (window.innerWidth < 980) setTimeout(() => $("autopsy").scrollIntoView({ behavior: "smooth", block: "start" }), 400);
  steps.forEach(([id, fn], k) => setTimeout(() => { fn(); const el = $(id); el.classList.remove("hidden"); el.classList.remove("reveal"); void el.offsetWidth; el.classList.add("reveal"); }, 180 + k * 420));
}

function renderAutopsy() {
  const s = last.sk.stats;
  const t = [["lines", s.lines], ["paragraphs", s.paragraphs], ["data fields", s.fields], ["decisions", s.decisions], ["loops", s.loops], ["business rules", s.rules]];
  $("tiles").innerHTML = t.map(([k, v], i) => `<div class="tile ${i === 5 ? "g" : ""}"><b data-v="${v}">0</b><span>${k}</span></div>`).join("");
  $("warn").innerHTML = last.program.warnings.length ? `<b style="color:var(--amber)">⚠ Needs a human:</b><br>` + last.program.warnings.map(esc).join("<br>") : "";
  document.querySelectorAll("#tiles b").forEach((b) => { const v = Number(b.dataset.v); let n = 0; const step = Math.max(1, Math.ceil(v / 18)); const iv = setInterval(() => { n = Math.min(v, n + step); b.textContent = n; if (n >= v) clearInterval(iv); }, 30); });
}

// Highlight and scroll to a 1-based line number inside a textarea.
function scrollToLine(ta, lineNo) {
  const lines = ta.value.split("\n");
  const target = Math.max(1, Math.min(lineNo, lines.length));
  const start = lines.slice(0, target - 1).reduce((n, l) => n + l.length + 1, 0);
  const end = start + lines[target - 1].length;
  ta.focus();
  ta.setSelectionRange(start, end);
  // Scroll the textarea to the selected line by using a temporary clone to
  // measure the pixel height of the preceding text.
  const style = getComputedStyle(ta);
  const mirror = document.createElement("div");
  mirror.style.cssText = `position:absolute;visibility:hidden;overflow:auto;white-space:pre-wrap;word-wrap:break-word;width:${ta.clientWidth}px;padding:${style.padding};font:${style.font};line-height:${style.lineHeight};border:${style.border};box-sizing:${style.boxSizing}`;
  mirror.textContent = ta.value.slice(0, start);
  document.body.appendChild(mirror);
  const offset = mirror.scrollHeight;
  document.body.removeChild(mirror);
  ta.scrollTop = Math.max(0, offset - ta.clientHeight / 2);
}

function renderSkeleton() {
  const { nodes, edges, rules, constants } = last.sk;
  // layered layout: depth = shortest call distance from the entry paragraph
  const depth = new Map([[nodes[0]?.id, 0]]);
  const q = [nodes[0]?.id];
  while (q.length) { const n = q.shift(); for (const e of edges.filter((e) => e.from === n)) if (!depth.has(e.to)) { depth.set(e.to, depth.get(n) + 1); q.push(e.to); } }
  nodes.forEach((n) => { if (!depth.has(n.id)) depth.set(n.id, Math.max(0, ...depth.values()) + 1); });
  const cols = new Map();
  nodes.forEach((n) => { const d = depth.get(n.id); cols.set(d, [...(cols.get(d) ?? []), n]); });
  const colW = 300, nodeW = 214, nodeH = 64, gapY = 26;
  const maxRows = Math.max(...[...cols.values()].map((c) => c.length));
  const H = Math.max(150, maxRows * (nodeH + gapY) + 40);
  const pos = new Map();
  [...cols.entries()].forEach(([d, list]) => {
    const total = list.length * nodeH + (list.length - 1) * gapY;
    list.forEach((n, i) => pos.set(n.id, { x: 20 + d * colW, y: (H - total) / 2 + i * (nodeH + gapY) }));
  });
  const width = 40 + Math.max(...cols.keys()) * colW + nodeW;
  const svg = $("graph");
  svg.setAttribute("viewBox", `0 0 ${width} ${H}`);
  const ruleCount = (id) => rules.filter((r) => r.para === id).length;
  let html = `<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="#39ff9e"/></marker><marker id="arA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="#ffb84d"/></marker></defs>`;
  edges.forEach((e) => {
    const a = pos.get(e.from), b = pos.get(e.to); if (!a || !b) return;
    const x1 = a.x + nodeW, y1 = a.y + nodeH / 2, x2 = b.x, y2 = b.y + nodeH / 2;
    const loop = e.kind === "loop", col = loop ? "#ffb84d" : "#39ff9e";
    const mx = (x1 + x2) / 2;
    html += `<path d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2 - 2},${y2}" fill="none" stroke="${col}" stroke-width="2" ${loop ? 'stroke-dasharray="6 5"' : ""} marker-end="url(#${loop ? "arA" : "ar"})" opacity=".9"/>`;
    if (e.label) html += `<text x="${x2 - 6}" y="${y2 - 10}" fill="#ffb84d" font-size="11" font-family="JetBrains Mono" text-anchor="end">↻ ${esc(e.label.length > 24 ? e.label.slice(0, 23) + "…" : e.label)}</text>`;
  });
  nodes.forEach((n) => {
    const p = pos.get(n.id), rc = ruleCount(n.id);
    html += `<g class="node" data-id="${esc(n.id)}" style="cursor:pointer">
      <path d="M${p.x},${p.y + nodeH} L${p.x},${p.y + 18} Q${p.x},${p.y} ${p.x + 18},${p.y} L${p.x + nodeW - 18},${p.y} Q${p.x + nodeW},${p.y} ${p.x + nodeW},${p.y + 18} L${p.x + nodeW},${p.y + nodeH} Z" fill="${n.entry ? "#0f2a1c" : "#151a22"}" stroke="${n.entry ? "#39ff9e" : "#334"}" stroke-width="1.5"/>
      <text x="${p.x + 14}" y="${p.y + 26}" fill="#e9e3d3" font-size="13" font-weight="600" font-family="JetBrains Mono">${esc(n.id)}</text>
      <text x="${p.x + 14}" y="${p.y + 46}" fill="#8b93a3" font-size="11" font-family="Space Grotesk">${n.stmts} steps · ${rc} rule${rc === 1 ? "" : "s"} · ${n.writes.length} fields changed</text>
    </g>`;
  });
  svg.innerHTML = html;
  svg.querySelectorAll(".node").forEach((g) => (g.onclick = () => highlight(g.dataset.id)));
  $("params").innerHTML = constants.length ? `<span class="note" style="margin:0 6px 0 0">Hard-coded parameters:</span>` + constants.slice(0, 12).map((c) => `<span class="chip" title="used in ${c.uses} rule(s)">${esc(c.value)}</span>`).join("") : "";
  const consts = new Set(constants.map((c) => c.value));
  const mark = (s) => esc(s).replace(/(^|[\s(−×÷+])(\d[\d.]*)(?=$|[\s),])/g, (m, a, n) => (consts.has(n) ? `${a}<span class="k">${n}</span>` : m));
  $("rules").innerHTML = rules.map((r) => `<div class="rule" data-p="${esc(r.para)}" data-line="${r.line}" style="cursor:pointer"><span class="l">L${r.line}</span><div>${r.when.map((w) => `<span class="when">IF ${mark(w)}</span>`).join("")}<div>${mark(r.then)}</div></div></div>`).join("") || `<div class="note">No calculations found.</div>`;
  document.querySelectorAll(".rule[data-line]").forEach((el) => (el.onclick = () => scrollToLine($("src"), Number(el.dataset.line))));
}
function highlight(id) {
  document.querySelectorAll(".rule").forEach((r) => r.classList.toggle("hl", r.dataset.p === id));
  const first = document.querySelector(`.rule[data-p="${CSS.escape(id)}"]`);
  if (first) first.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function hl(code) {
  const re = /(\/\/[^\n]*)|("(?:[^"\\]|\\.)*")|\b(function|const|let|return|if|else|while|for|do|throw|new|try|catch|import|from|export|true|false)\b|\b(\d+(?:\.\d+)?)\b|([A-Za-z_]\w*)(?=\()/g;
  let out = "", i = 0, m;
  while ((m = re.exec(code))) {
    out += esc(code.slice(i, m.index));
    const cls = m[1] ? "cm" : m[2] ? "str" : m[3] ? "kw" : m[4] ? "num" : "fn";
    out += `<span class="${cls}">${esc(m[0])}</span>`;
    i = m.index + m[0].length;
  }
  return out + esc(code.slice(i));
}
let codeTab = "ts";
function renderCode() {
  $("code").innerHTML = codeTab === "ts" ? hl(last.res.ts) : esc(last.sk.spec);
}
document.querySelectorAll("#codeTabs button").forEach((b) => (b.onclick = () => { codeTab = b.dataset.t; document.querySelectorAll("#codeTabs button").forEach((x) => x.classList.toggle("on", x === b)); if (last) renderCode(); }));
const download = (name, text) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
$("dlTs").onclick = () => last && download(`${last.res.entry}.ts`, last.res.ts);
$("dlSpec").onclick = () => last && download("requirements.md", last.sk.spec);
$("dlRt").onclick = async () => download("runtime.ts", await fetch("lib/runtime.ts").then((r) => r.text()));

function outBox(cap, lines, cls = "") { return `<div class="out ${cls}"><span class="cap">${cap}</span>${esc(lines.join("\n"))}</div>`; }
function renderProof() {
  const cases = golden?.programs?.[current];
  const original = current !== "own" && cases && $("src").value.trim() === (window.__orig?.[current] ?? "").trim();
  if (!original) {
    $("score").textContent = "–";
    $("scoreTxt").innerHTML = "No recording of this program's original run yet. Record it with the real compiler: <code>npm run golden</code> (GnuCOBOL). Meanwhile, run the resurrected code below.";
    $("cases").innerHTML = "";
    $("tryIn").value = "";
    $("tryOut").innerHTML = `<span class="cap">Resurrected output</span>`;
    return;
  }
  let ok = 0;
  $("cases").innerHTML = cases.map((c) => {
    const r = runResurrected(last.res.js, last.res.entry, c.input);
    const same = !r.error && JSON.stringify(r.out) === JSON.stringify(c.output);
    if (same) ok++;
    return `<div class="inputs">input: ${esc(c.input.join(" · "))}</div><div class="case"><div class="ok ${same ? "" : "bad"}">${same ? "✓" : "✗"}</div>${outBox("Original COBOL (GnuCOBOL)", c.output)}${outBox("Resurrected TypeScript", r.error ? ["ERROR: " + r.error] : r.out)}</div>`;
  }).join("");
  $("score").textContent = `${ok}/${cases.length}`;
  $("scoreTxt").innerHTML = `runs identical <b>byte for byte</b> to the original<br>recorded with ${esc(golden.compiler)}`;
  $("tryIn").value = cases[0].input.join("\n");
}
$("tryGo").onclick = () => {
  if (!last) return;
  const r = runResurrected(last.res.js, last.res.entry, $("tryIn").value.split("\n"));
  $("tryOut").innerHTML = `<span class="cap">Resurrected output · ${r.ms.toFixed(1)} ms</span>${esc(r.error ? "ERROR: " + r.error : r.out.join("\n"))}`;
};
$("raise").onclick = raise;

(async () => {
  renderGraves();
  await loadGolden();
  window.__orig = {};
  await Promise.all(SAMPLES.filter((s) => s.id !== "own").map(async (s) => { window.__orig[s.id] = await fetch(`samples/${s.id}.cbl`).then((r) => r.text()); }));
  await pick("payroll");
})();
