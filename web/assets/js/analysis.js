import { segmentForHighlight, scrub } from "./model.js";
export const MAX = 60000;
const stop = new Set(
  "these those this that were with from about there have than their into said they them would could been also will more what when where which some after before over according".split(
    " ",
  ),
);
const words = (t) =>
  t.toLowerCase().match(/\p{L}[\p{L}\p{M}]{2,}|\d+(?:[.,]\d+)*/gu) || [];
const terms = (t) => words(t).filter((w) => !stop.has(w));
const figures = (t) => [
  ...new Set(t.match(/[$€£₹]?\d[\d,]*(?:\.\d+)?%?/g) || []),
];
export const sentences = (t) =>
  t
    .split(/\n+|(?<=[?!.।])\s+(?=[\p{Lu}\p{N}"“\u0900-\u09ff])/u)
    .map((x) => x.trim())
    .filter(Boolean);
const rhetoric = [
  ["Urgency", /\b(share this|act now|before they delete|wake up)\b/i],
  [
    "Absolute language",
    /\b(everyone|never|always|nobody|no one|undeniable)\b/i,
  ],
  [
    "Secrecy",
    /\b(hiding|cover.up|silenced|won't tell|don't want you to know)\b/i,
  ],
  [
    "Loaded wording",
    /\b(shocking|disgrace|terrified|outrageous|scam|traitor|corrupt)\b/i,
  ],
  ["Uncertainty", /\b(may|could|reportedly|allegedly|might)\b/i],
  ["Attribution", /\b(said|according to|reported|stated|told)\b/i],
];
function context(text) {
  const lines = sentences(text),
    headline = lines[0] || "",
    body = new Set(terms(lines.slice(1).join(" ")));
  const head = [...new Set(terms(headline))];
  const names = (s) =>
    [
      ...new Set(
        s.match(/\b[A-Z][a-z]+(?: [A-Z][a-z]+){1,4}\b|\b[A-Z]{2,7}\b/g) || [],
      ),
    ].slice(0, 8);
  const claims = lines
    .filter(
      (x) =>
        x.length >= 25 &&
        x.length <= 600 &&
        !x.endsWith("?") &&
        /\d|\b(said|voted|reported|approved|announced|recorded|confirmed|is|are|was|were|has|will)\b/i.test(
          x,
        ),
    )
    .slice(0, 30);
  return {
    headline,
    overlap:
      head.length && body.size
        ? head.filter((w) => body.has(w)).length / head.length
        : null,
    unmatched: head.filter((w) => !body.has(w)),
    claims,
    figures: figures(text).slice(0, 40),
    entities: lines
      .map((s) => ({ s, names: names(s), numbers: figures(s) }))
      .filter((x) => x.names.length || x.numbers.length)
      .slice(0, 25),
    cues: rhetoric
      .map(([name, rx]) => ({
        name,
        lines: lines.filter((s) => rx.test(s)).slice(0, 10),
      }))
      .filter((x) => x.lines.length),
  };
}
// This is a retrieval aid. Shared words and differing numbers do not resolve a claim.
export function retrieve(claim, source) {
  const docs = sentences(source)
    .filter((s) => s.length > 12)
    .slice(0, 400);
  if (!docs.length) return [];
  const q = [...new Set(terms(claim))],
    bag = docs.map((s) => terms(s)),
    avg = bag.reduce((s, d) => s + d.length, 0) / docs.length || 1;
  const idf = q.map((t) =>
    Math.log(
      (docs.length + 1) / (bag.filter((d) => d.includes(t)).length + 0.5),
    ),
  );
  return bag
    .map((d, i) => {
      let score = 0,
        hits = 0;
      q.forEach((t, j) => {
        const n = d.filter((w) => w === t).length;
        if (n) {
          hits++;
          score +=
            (idf[j] * n * 2.2) / (n + 1.2 * (0.25 + (0.75 * d.length) / avg));
        }
      });
      const nums = figures(docs[i]),
        missing = figures(claim).filter((n) => !nums.includes(n));
      const neg = (t) => /\b(no|not|never|denied|false|rejected)\b/i.test(t);
      return {
        text: docs[i],
        score,
        hits,
        missing,
        negation: neg(claim) !== neg(docs[i]),
      };
    })
    .filter((x) => x.hits >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
export function review(det, text) {
  if (!text.trim() || text.length > MAX)
    throw Error("Enter a document of 1–60,000 characters.");
  const list = text.toLowerCase().match(/\p{L}+/gu) || [];
  const letters = (text.match(/\p{L}/gu) || []).length || 1;
  const latin = (text.match(/\p{Script=Latin}/gu) || []).length / letters;
  const tokens = new Map();
  for (const t of list) tokens.set(t, (tokens.get(t) || 0) + 1);
  let entropy = 0;
  for (const n of tokens.values()) {
    const f = n / list.length;
    entropy -= f * Math.log2(f);
  }
  const lines = sentences(text),
    dupes =
      1 -
      new Set(lines.map((s) => s.toLowerCase())).size /
        Math.max(1, lines.length);
  const blocked = [];
  if (latin < 0.85)
    blocked.push(
      "Only English news prose is supported. Most or some letters are outside the Latin alphabet.",
    );
  if (list.length < 40)
    blocked.push("Provide at least 40 words of article text.");
  if (list.length >= 40 && (tokens.size < 18 || entropy < 3.2 || dupes > 0.5))
    blocked.push("Too much repetition to estimate style.");
  const info = { count: list.length, entropy, dupes, ...context(text) };
  if (blocked.length) return { ...info, blocked };
  const raw = det.analyze(text);
  if (raw.nWords < 40 || raw.coverage < 0.6)
    return {
      ...info,
      blocked: [
        "Too little familiar English text remains after preprocessing.",
      ],
      coverage: raw.coverage,
    };
  const titleEnd = text.indexOf("\n");
  const variants = [
    ["Original", text],
    ["Lowercase", text.toLowerCase()],
    ["Uppercase", text.toUpperCase()],
    ["Quiet punctuation", text.replace(/[!?]+/g, ".")],
    ["Numbers masked", text.replace(/\d/g, "0")],
    ["Publisher cues removed", scrub(text)],
    ["Sentence order reversed", lines.slice().reverse().join(" ")],
    ["Quotes removed", text.replace(/["“”][^"“”]+["“”]/g, " ")],
    [
      "Body only",
      titleEnd >= 0 ? text.slice(titleEnd + 1) : lines.slice(1).join(" "),
    ],
  ];
  const runs = variants.map(([name, s], i) => {
    const r = i ? det.analyze(s) : raw;
    return { name, p: r.nWords >= 40 && r.coverage >= 0.6 ? r.p : null };
  });
  const unstable = runs
    .slice(1, 4)
    .some(
      (x) =>
        x.p !== null &&
        (Math.abs(x.p - raw.p) > 0.25 || x.p >= 0.5 !== raw.p >= 0.5),
    );
  const warnings = [];
  if (raw.nWords < 80)
    warnings.push("Short article. Estimates below 80 words are less reliable.");
  if (raw.coverage < 0.71)
    warnings.push("Vocabulary differs from the training corpus.");
  if (unstable)
    warnings.push(
      "Formatting alone changes this estimate substantially. Inspect the stability tests.",
    );
  const segs = segmentForHighlight(text, raw.tokenScore);
  const peak = segs.reduce((v, x) => Math.max(v, Math.abs(x.score)), 1e-8);
  return {
    ...info,
    blocked,
    warnings,
    unstable,
    coverage: raw.coverage,
    p: raw.p,
    uncalibrated: raw.pRaw,
    runs,
    logit: raw.logit,
    lexical: raw.tfidfLogit,
    intercept: det.m.intercept,
    version: det.m.version,
    terms: raw.terms.slice(0, 60),
    ling: raw.ling.sort((a, b) => Math.abs(b.contrib) - Math.abs(a.contrib)),
    marks: segs.map((x) => ({ ...x, hot: Math.abs(x.score) >= peak * 0.2 })),
  };
}
