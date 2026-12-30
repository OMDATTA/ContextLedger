import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/source-serif-4/latin-600.css";
import "../css/styles.css";
import { useRef, useEffect, useState, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowUpRight,
  FileUp,
  Trash2,
  Moon,
  Sun,
  Download,
  Printer,
  LockKeyhole,
  FileText,
  BookOpen,
  ChartNoAxesColumn,
  Search,
  ChevronDown,
  PanelLeft,
  FlaskConical,
} from "lucide-react";
import { SAMPLES } from "./samples.js";
import { retrieve, MAX } from "./analysis.js";
import { readDocuments, download } from "./files";
import metrics from "../data/report.json";
type Detail = {
  p?: number;
  uncalibrated: number;
  version: string;
  count: number;
  entropy: number;
  dupes: number;
  blocked: string[];
  warnings: string[];
  unstable: boolean;
  headline: string;
  overlap: number | null;
  unmatched: string[];
  coverage: number;
  claims: string[];
  figures: string[];
  entities: { s: string; names: string[]; numbers: string[] }[];
  cues: { name: string; lines: string[] }[];
  terms: { term: string; contrib: number; count: number }[];
  ling: { label: string; value: number; typical: number; contrib: number }[];
  runs: { name: string; p: number | null }[];
  marks: { hot: boolean; text: string; score: number }[];
  intercept: number;
  lexical: number;
  logit: number;
};
const pct = (n?: number | null) =>
  n == null ? "—" : (n * 100).toFixed(2) + "%";
const score = (r: Detail) =>
  r.p == null
    ? "Withheld"
    : r.p < 0.01
      ? "<1%"
      : r.p > 0.99
        ? ">99%"
        : (100 * r.p).toFixed(1) + "%";
const label = (r: Detail) =>
  r.p == null
    ? "Insufficient input"
    : r.unstable
      ? "Sensitive to formatting"
      : r.warnings.length
        ? "Limited evidence"
        : r.p > 0.65
          ? "Closer to flagged sources"
          : r.p < 0.35
            ? "Closer to Reuters copy"
            : "Mixed style signals";
const names = ["Wire report", "Sensational post", "Opinion"];
const examples = Object.values(SAMPLES);
const tools = ["Overview", "Language", "Stability", "Evidence", "Compare"];
function Rows({ rows }: { rows: (number | string)[][] }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {rows[0].map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(1).map((row, i) => (
            <tr key={i}>
              {row.map((x, j) => (
                <td key={j}>{x}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Bar({ p }: { p: number }) {
  return (
    <div className="track">
      <div style={{ width: p * 100 + "%" }} />
    </div>
  );
}
function Summary({ r, tab }: { r: Detail; tab: (name: string) => void }) {
  const bin = Math.min(9, Math.floor((r.p || 0) * 10));
  const a = metrics.calibration.reliability.platt.find((b) => b.bin === bin),
    b = metrics.ood.reliability.find((b) => b.bin === bin);
  return (
    <>
      <div className="eyeline">
        Style resemblance <span>ISOT · v{r.version || "1"}</span>
      </div>
      {r.p == null ? (
        <div role="status">
          <h2>Estimate withheld</h2>
          {r.blocked.map((x) => (
            <p key={x}>{x}</p>
          ))}
          <p>Use a complete English article. Aim for 80 words or more.</p>
        </div>
      ) : (
        <>
          <div className="score">
            <strong>{score(r)}</strong>
            <div>
              <h2>{label(r)}</h2>
              <p>
                Estimated probability of the flagged-source class in the
                training corpus.
              </p>
            </div>
          </div>
          <div className="ruler">
            <i
              style={{ left: Math.min(99.8, Math.max(0.2, r.p * 100)) + "%" }}
            />
          </div>
          <div className="ends">
            <span>Reuters style</span>
            <span>Mixed</span>
            <span>Flagged-source style</span>
          </div>
          {r.warnings.map((w) => (
            <div className="warn" key={w}>
              {w}
            </div>
          ))}
          <div className="pair">
            <div>
              <small>Vocabulary covered</small>
              <strong>{pct(r.coverage)}</strong>
            </div>
            <div>
              <small>Headline terms in body</small>
              <strong>{pct(r.overlap)}</strong>
            </div>
          </div>
          <div className="eyeline">
            Formatting test
            <button onClick={() => tab("Stability")}>
              All tests <ArrowUpRight />
            </button>
          </div>
          {r.runs.slice(0, 3).map((x) => (
            <div key={x.name} className="measure">
              <span>{x.name}</span>
              <Bar p={x.p || 0} />
              <b>{pct(x.p)}</b>
            </div>
          ))}
          <details>
            <summary>What does this number mean?</summary>
            <p>
              For scores in the {bin * 10}–{(bin + 1) * 10}% range, the fraction
              labelled misleading was{" "}
              {a
                ? pct(a.frac_pos) + " in ISOT (n=" + a.count + ")"
                : "unavailable in ISOT"}{" "}
              and{" "}
              {b
                ? pct(b.frac_pos) + " in WELFake (n=" + b.count + ")"
                : "unavailable in WELFake"}
              . The underlying label definitions and sources differ.
            </p>
          </details>
        </>
      )}
      <div className="note">
        Style cannot establish accuracy. Check the dates, figures and sources
        behind individual claims.
      </div>
      <button className="link" onClick={() => tab("Evidence")}>
        Review candidate claims <ArrowRight />
      </button>
    </>
  );
}
function Language({ r }: { r: Detail }) {
  return (
    <>
      <h2>Language and attribution</h2>
      {r.p != null && (
        <>
          <p>
            Approximate word highlights distribute each phrase weight across its
            words. <mark>Red</mark> moves toward flagged examples,{" "}
            <mark className="green">teal</mark> toward Reuters.
          </p>
          <div className="excerpt">
            {r.marks.slice(0, 1400).map((s, i) =>
              s.hot ? (
                <mark
                  key={i}
                  className={s.score < 0 ? "green" : ""}
                  title={s.score.toFixed(3)}
                >
                  {s.text}
                </mark>
              ) : (
                s.text
              ),
            )}
            {r.marks.length > 1400 && " … [preview shortened]"}
          </div>
          <details open>
            <summary>Phrase weights</summary>
            <Rows
              rows={[
                ["Term", "Count", "Logit change"],
                ...r.terms
                  .slice(0, 12)
                  .map((x) => [x.term, x.count, x.contrib.toFixed(3)]),
              ]}
            />
          </details>
          <details>
            <summary>All 15 style features</summary>
            <Rows
              rows={[
                ["Feature", "Value", "Mean", "Change"],
                ...r.ling.map((x) => [
                  x.label,
                  x.value.toFixed(2),
                  x.typical.toFixed(2),
                  x.contrib.toFixed(3),
                ]),
              ]}
            />
            <p>
              Before calibration the intercept ({r.intercept.toFixed(3)}), word
              contribution ({r.lexical.toFixed(3)}) and style contribution (
              {(r.logit - r.intercept - r.lexical).toFixed(3)}) sum to{" "}
              {r.logit.toFixed(3)}.
            </p>
          </details>
        </>
      )}
      <h3>Headline and body</h3>
      <p>
        Terms from the opening line or sentence missing from the body:{" "}
        {r.unmatched.join(", ") || "none found"}. This is a word comparison, not
        an entailment test.
      </p>
      <h3>Rhetorical cues</h3>
      <p>
        These rules locate wording worth reading in context. They cannot
        identify intent.
      </p>
      {!r.cues.length && <p>No matching phrases.</p>}
      {r.cues.map((c) => (
        <details key={c.name}>
          <summary>
            {c.name} · {c.lines.length}
          </summary>
          {c.lines.map((s, i) => (
            <blockquote key={i}>{s}</blockquote>
          ))}
        </details>
      ))}
      <h3>Names and figures in context</h3>
      <p>Capitalised phrases and numbers grouped by sentence.</p>
      {r.entities.map((x, i) => (
        <details key={i}>
          <summary>{[...x.names, ...x.numbers].join(" · ")}</summary>
          <p>{x.s}</p>
        </details>
      ))}
    </>
  );
}
function Stability({ r }: { r: Detail }) {
  return (
    <>
      <h2>Prediction stability</h2>
      <p>
        Each row reruns the same model after one edit. Formatting can change the
        classification even when the claim stays the same.
      </p>
      {r.p == null ? (
        <p>Withheld until the article passes input checks.</p>
      ) : (
        <>
          {r.runs.map((x) => (
            <div key={x.name} className="measure">
              <span>{x.name}</span>
              <Bar p={x.p || 0} />
              <b>{pct(x.p)}</b>
            </div>
          ))}
          <p>
            Formatting warning triggers on a change over 25 percentage points or
            a crossing of 50% in the case and punctuation tests. Removing quotes
            or headlines can change meaning. A dash marks an insufficient
            variant.
          </p>
          <Rows
            rows={[
              ["Diagnostic", "Result"],
              ["Raw score", pct(r.uncalibrated)],
              ["Platt calibrated", pct(r.p)],
              ["Repeated sentences", pct(r.dupes)],
              ["Word entropy", r.entropy.toFixed(2) + " bits"],
            ]}
          />
        </>
      )}
    </>
  );
}
type Reference = {
  title: string;
  url: string;
  excerpt: string;
  revision: number;
};
function Evidence({ r }: { r: Detail }) {
  const [claim, setClaim] = useState(r.claims[0] || ""),
    [source, setSource] = useState(""),
    [query, setQuery] = useState(""),
    [status, setStatus] = useState(""),
    [items, setItems] = useState<Reference[]>([]),
    [ref, setRef] = useState<Reference | null>(null);
  const results: {
    hits: number;
    text: string;
    missing: string[];
    negation: boolean;
  }[] = useMemo(() => retrieve(claim, source), [claim, source]);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function lookup() {
    request.current?.abort();
    const c = new AbortController();
    request.current = c;
    setItems([]);
    setStatus("Searching…");
    const timer = setTimeout(() => c.abort(), 12000);
    try {
      const res = await fetch("/api/references", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
        signal: c.signal,
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (request.current !== c) return;
      setItems(data.sources);
      setStatus(
        data.sources.length
          ? "Retrieved " + new Date(data.retrieved).toLocaleString()
          : "No results. Try another topic.",
      );
    } catch {
      if (request.current === c)
        setStatus(
          "Lookup unavailable. Paste an excerpt below or use the deployed reference service.",
        );
    } finally {
      clearTimeout(timer);
    }
  }
  return (
    <>
      <h2>Evidence notebook</h2>
      <p>
        Choose a candidate sentence or enter a claim. The extractor uses dates,
        figures and reporting verbs.
      </p>
      <select
        aria-label="Candidate sentences"
        value={claim}
        onChange={(e) => setClaim(e.target.value)}
      >
        <option value="">Enter a claim</option>
        {r.claims.map((x, i) => (
          <option key={i} value={x}>
            {i + 1}. {x.slice(0, 85)}
          </option>
        ))}
      </select>
      <textarea
        aria-label="Claim"
        value={claim}
        maxLength={600}
        onChange={(e) => setClaim(e.target.value)}
      />
      <details>
        <summary>Find a reference on Wikipedia</summary>
        <p>
          Search sends only the query below to the server and English Wikipedia.
          Check the primary sources cited by the article.
        </p>
        <input
          aria-label="Reference query"
          placeholder="Topic or English Wikipedia URL"
          maxLength={280}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button disabled={query.trim().length < 3} onClick={lookup}>
          <Search />
          Search Wikipedia
        </button>
        <p role="status">{status}</p>
        {items.map((x) => (
          <button
            key={x.url}
            onClick={() => {
              setSource(x.excerpt);
              setRef(x);
            }}
          >
            {x.title}
          </button>
        ))}
      </details>
      <h3>Reference passage</h3>
      {ref && (
        <p>
          <a
            href={ref.url + "&oldid=" + ref.revision}
            target="_blank"
            rel="noreferrer"
          >
            {ref.title} · Wikipedia contributors
          </a>{" "}
          · CC BY-SA
        </p>
      )}
      <textarea
        aria-label="Reference passage"
        placeholder="Paste the original announcement, transcript or other source…"
        value={source}
        maxLength={30000}
        onChange={(e) => {
          setSource(e.target.value);
          setRef(null);
        }}
      />
      <p>
        BM25 ranks related sentences locally. Check differences manually. A
        shared phrase is not independent corroboration.
      </p>
      {source && claim && !results.length && (
        <div className="note">
          Insufficient overlap to identify a relevant passage.
        </div>
      )}
      {results.map((x, i) => (
        <blockquote key={i}>
          {x.text}
          <p>
            {x.hits} shared terms {x.negation && "· Check negation"}{" "}
            {x.missing.length
              ? "· Figures absent here: " + x.missing.join(", ")
              : ""}
          </p>
        </blockquote>
      ))}
    </>
  );
}
function Compare({
  all,
  docs,
  add,
}: {
  all: Detail[];
  docs: string[];
  add: (extra: string[]) => void;
}) {
  const [draft, setDraft] = useState("");
  return (
    <>
      <h2>Compare coverage</h2>
      <p>
        Use up to eight articles on one event. Import CSV with a text column or
        a JSON array of articles using the upload button.
      </p>
      <textarea
        aria-label="Another article"
        value={draft}
        maxLength={MAX}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Paste another account…"
      />
      <button
        disabled={!draft.trim() || all.length >= 8}
        onClick={() => {
          add([draft]);
          setDraft("");
        }}
      >
        Add to comparison
      </button>
      {all.length === 1 && (
        <button onClick={() => add(examples.filter((s) => s !== docs[0]))}>
          Compare fictional samples
        </button>
      )}
      <Rows
        rows={[
          ["Article", "Words", "Style score", "Reading"],
          ...all.map((x, i) => ["#" + (i + 1), x.count, score(x), label(x)]),
        ]}
      />
      {all.map((x, i) => (
        <details open key={i}>
          <summary>
            {i + 1}. {x.headline.slice(0, 120)}
          </summary>
          <p>Figures · {x.figures.join(", ") || "None located"}</p>
          <p>Cues · {x.cues.map((c) => c.name).join(", ") || "None located"}</p>
          {i > 0 && (
            <p>
              Figures in the first article absent here ·{" "}
              {all[0].figures
                .filter((n) => !x.figures.includes(n))
                .join(", ") || "None"}
            </p>
          )}
        </details>
      ))}
    </>
  );
}
function Lab() {
  const [test, setTest] = useState("WELFake");
  const [view, setView] = useState("Calibration");
  const cal = metrics.calibration.platt,
    ood = metrics.ood.scores;
  const bins =
    test === "WELFake"
      ? metrics.ood.reliability
      : metrics.calibration.reliability.platt;
  return (
    <section className="reading">
      <h1>Model lab</h1>
      <p>
        The same writing classifier loses{" "}
        {((cal.accuracy - ood.accuracy) * 100).toFixed(1)} percentage points of
        accuracy on a different corpus. These are archived experiments. Changes
        to the training code have not been benchmarked on the full datasets.
      </p>
      <div className="labgrid">
        <div className="sheet">
          <div className="tabs">
            {[
              "Calibration",
              "Classifiers",
              "Topics",
              "Imbalance",
              "Embeddings",
            ].map((v) => (
              <button
                key={v}
                aria-pressed={view === v}
                onClick={() => setView(v)}
              >
                {v}
              </button>
            ))}
          </div>
          {view === "Calibration" && (
            <>
              <h2>Reliability by score range</h2>
              <select
                aria-label="Corpus"
                value={test}
                onChange={(e) => setTest(e.target.value)}
              >
                <option>WELFake</option>
                <option>ISOT</option>
              </select>
              <p>
                Bars show observed positive frequency. The vertical tick marks
                the average prediction.
              </p>
              {bins.map((b) => (
                <div className="measure" key={b.bin}>
                  <span>
                    {b.bin * 10}–{10 + b.bin * 10}% · {b.count}
                  </span>
                  <div className="track">
                    <div style={{ width: pct(b.frac_pos) }} />
                    <i style={{ left: pct(b.mean_pred) }} />
                  </div>
                  <b>{pct(b.frac_pos)}</b>
                </div>
              ))}
            </>
          )}
          {view === "Classifiers" && (
            <>
              <h2>ISOT comparison</h2>
              <p>
                The hybrid row uses uncalibrated predictions. The deployed model
                applies Platt scaling.
              </p>
              <Rows
                rows={[
                  ["Model", "Accuracy", "Macro F1", "AUC", "ECE"],
                  ...metrics.models.map((m) => [
                    m.name.replace(" (deployed)", " (raw)"),
                    pct(m.accuracy),
                    m.macro_f1,
                    m.roc_auc,
                    pct(m.ece),
                  ]),
                  [
                    "Hybrid + Platt",
                    pct(cal.accuracy),
                    cal.macro_f1,
                    cal.roc_auc,
                    pct(cal.ece),
                  ],
                ]}
              />
            </>
          )}
          {view === "Topics" && (
            <>
              <h2>Topic holdouts</h2>
              <p>
                Original preprocessing saw each topic before the classifier
                excluded it. Treat this as an exploratory comparison.
              </p>
              <Rows
                rows={[
                  ["Topic", "Test n", "Seen", "Excluded"],
                  ...metrics.topic_holdout.map((t) => [
                    t.label,
                    t.n_test,
                    pct(t.acc_seen),
                    pct(t.acc_held_out),
                  ]),
                ]}
              />
            </>
          )}
          {view === "Imbalance" && (
            <>
              <h2>10% prevalence study</h2>
              <Rows
                rows={[
                  ["Setting", "Precision", "Recall", "F1"],
                  ...Object.entries(metrics.imbalance.results).map(([k, m]) => [
                    k,
                    pct(m.precision),
                    pct(m.recall),
                    m.f1,
                  ]),
                ]}
              />
            </>
          )}
          {view === "Embeddings" && (
            <>
              <h2>Shared 10,000-article sample</h2>
              <p>
                These models were evaluated offline. The browser uses TF-IDF and
                linguistic features.
              </p>
              <Rows
                rows={[
                  ["Model", "WELFake accuracy", "ROC-AUC"],
                  ...Object.entries(metrics.embeddings.ood).map(([k, m]) => [
                    k,
                    pct(m.accuracy),
                    m.roc_auc,
                  ]),
                ]}
              />
            </>
          )}
        </div>
        <aside className="sheet">
          <h2>Transfer performance</h2>
          <Rows
            rows={[
              ["Corpus", "Accuracy", "ECE", "Brier"],
              ["ISOT", pct(cal.accuracy), pct(cal.ece), cal.brier],
              ["WELFake", pct(ood.accuracy), pct(ood.ece), ood.brier],
            ]}
          />
          <h3>Source fingerprints</h3>
          <p>
            Markers alone reached {pct(metrics.marker_only_cv_accuracy)}{" "}
            cross-validation accuracy. With TF-IDF logistic regression, removing
            publisher cues changed accuracy from{" "}
            {pct(metrics.leakage.raw.accuracy)} to{" "}
            {pct(metrics.leakage.scrubbed.accuracy)}.
          </p>
          <h3>Overconfidence</h3>
          <p>
            {pct(metrics.ood.share_confident)} of external predictions were
            below 10% or above 90%. A high score on an unfamiliar outlet may
            still be wrong.
          </p>
        </aside>
      </div>
    </section>
  );
}
function Method() {
  const d = metrics.data;
  return (
    <section className="reading">
      <h1>Data and methods</h1>
      <div className="labgrid">
        <div className="sheet">
          <h2>What the classifier learned</h2>
          <p>
            The <a href={d.source}>ISOT mirror</a> pairs Reuters wire copy with
            articles from flagged sites. These are source labels. They do not
            establish the truth of individual statements.
          </p>
          <Rows
            rows={[
              [
                "Original articles",
                "After filtering",
                "Train",
                "Calibration",
                "Test",
              ],
              [
                d.rows_raw,
                d.rows_final,
                d.split_counts.train,
                d.split_counts.cal,
                d.split_counts.test,
              ],
            ]}
          />
          <h3>From text to estimate</h3>
          <p>
            After removing publisher markers, the browser combines 25,000 TF-IDF
            words and word pairs with 15 standardised style measurements. It
            applies logistic regression and Platt calibration. Numbers are
            normalised in the lexical model. Different dollar amounts can
            produce the same estimate.
          </p>
          <h3>Why test formatting?</h3>
          <p>
            Case, punctuation and attribution can dominate a prediction. Check
            Stability before relying on the estimate. An article with invented
            figures can resemble a wire report.
          </p>
          <h3>External evaluation</h3>
          <p>
            The archived{" "}
            <a href="https://huggingface.co/datasets/davanstrien/WELFake">
              WELFake
            </a>{" "}
            sample has {metrics.ood.n.toLocaleString()} articles with equal
            class counts. Filtering titles and text prefixes reduces overlap but
            does not guarantee independent publishers.
          </p>
        </div>
        <aside className="sheet">
          <h2>Scope and privacy</h2>
          <p>
            English reporting, mainly 2015–2018 politics and world affairs. The
            input checks use script, vocabulary, length and repetition. They
            cannot reliably identify every language.
          </p>
          <p>
            Do not use this for moderation, takedowns or rating individual
            journalists.
          </p>
          <p>
            Article scoring, file reading and comparison happen in this tab.
            Reference lookup sends the search field to the server and Wikipedia
            only when you choose Search. External links leave this site.
          </p>
          <p>
            Clear discards the active session. Exported files remain on your
            device.
          </p>
          <a href="https://github.com/OMDATTA/fake-news-misinformation-detector/blob/master/docs/MODEL_CARD.md">
            Read the model card ↗
          </a>
        </aside>
      </div>
    </section>
  );
}
const theme = () => {
  try {
    return localStorage.getItem("ledger-theme") === "dark";
  } catch {
    return false;
  }
};
function App() {
  const [dark, setDark] = useState(theme),
    [page, setPage] = useState("Review"),
    [tab, setTab] = useState("Overview");
  const [text, setText] = useState(SAMPLES.wire),
    [sample, setSample] = useState(0),
    [split, setSplit] = useState(49);
  const [state, setState] = useState<{ docs: string[]; all: Detail[] } | null>(
      null,
    ),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [exporting, setExporting] = useState(false);
  const file = useRef<HTMLInputElement>(null),
    worker = useRef<Worker | null>(null),
    version = useRef(0),
    frame = useRef<HTMLDivElement>(null);
  const r = state?.all[0];
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try {
      localStorage.setItem("ledger-theme", dark ? "dark" : "light");
    } catch {}
  }, [dark]);
  function cancel() {
    version.current++;
    worker.current?.terminate();
    worker.current = null;
    setBusy("");
    setError("");
    setExporting(false);
  }
  function edit(s: string) {
    cancel();
    setState(null);
    setSample(-1);
    setText(s);
    setTab("Overview");
  }
  function analyze(docs: string[], destination = "Overview") {
    cancel();
    setState(null);
    setTab(destination);
    if (!docs[0]?.trim()) {
      setError("Paste an article or choose an example.");
      return;
    }
    const run = version.current;
    setBusy("Reading article…");
    const w = new Worker("./worker.js", { type: "module" });
    worker.current = w;
    w.onerror = () => {
      if (run === version.current) {
        cancel();
        setError("Unable to start the model. Refresh and try again.");
      }
    };
    w.onmessage = ({ data }) => {
      if (run !== version.current) return;
      if (data.progress) {
        setBusy("Reviewed " + data.progress + " of " + docs.length);
        return;
      }
      cancel();
      if (data.error) setError(data.error);
      else setState({ docs, all: data.results });
    };
    w.postMessage(docs);
  }
  useEffect(() => {
    analyze([SAMPLES.wire]);
    return () => {
      worker.current?.terminate();
    };
  }, []);
  async function upload(f?: File) {
    if (!f) return;
    edit("");
    const id = version.current;
    setBusy("Reading file…");
    try {
      const docs = await readDocuments(f);
      if (id !== version.current) return;
      setText(docs[0]);
      analyze(docs, docs.length > 1 ? "Compare" : "Overview");
    } catch (e) {
      if (id === version.current) {
        cancel();
        setError(e instanceof Error ? e.message : "Unreadable document.");
      }
    }
  }
  function save(json: boolean) {
    if (!state) return;
    const rows = state.all.map((a, i) => ({
      article: i + 1,
      words: a.count,
      model: a.version ?? "withheld",
      score: a.p ?? null,
      reading: label(a),
      stability: a.runs,
      issues: a.blocked.length ? a.blocked : a.warnings,
    }));
    if (json)
      download(
        "review.json",
        JSON.stringify(rows, null, 2),
        "application/json",
      );
    else
      download(
        "review.csv",
        [
          "article,words,model,flagged_source_probability,reading",
          ...rows.map((x) =>
            [x.article, x.words, x.model, x.score, x.reading].join(","),
          ),
        ].join("\n"),
        "text/csv",
      );
    setExporting(false);
  }
  const count = useMemo(
    () => (text.trim() ? text.trim().split(/\s+/).length : 0),
    [text],
  );
  const size = (n: number) =>
    setSplit(Math.max(34, Math.min(66, Math.round(n))));
  return (
    <>
      <a className="skip" href="#main">
        Skip to workspace
      </a>
      <header>
        <div className="brand">
          <span className="symbol" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          ContextLedger
        </div>
        <nav>
          {["Review", "Model lab", "Methods"].map((x, i) => {
            const Icon = [PanelLeft, FlaskConical, BookOpen][i];
            return (
              <button
                key={x}
                aria-current={page === x ? "page" : undefined}
                onClick={() => {
                  setPage(x);
                  setExporting(false);
                  window.scrollTo(0, 0);
                }}
              >
                <Icon />
                {x}
              </button>
            );
          })}
        </nav>
        <button
          className="theme"
          aria-label={dark ? "Light mode" : "Dark mode"}
          onClick={() => setDark(!dark)}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
      </header>
      <main id="main">
        <div hidden={page !== "Review"}>
          <div className="titlebar">
            <div>
              <h1>Article review</h1>
              <p>
                Inspect the language of a news story and trace its claims to
                source material.
              </p>
            </div>
            <div className="actions">
              <span className="local">
                <LockKeyhole />
                Local analysis
              </span>
              <button
                disabled={!state}
                className="outlined"
                aria-expanded={exporting}
                onClick={() => setExporting(!exporting)}
              >
                <Download />
                Export
                <ChevronDown />
              </button>
              {exporting && (
                <div className="menu">
                  <button onClick={() => save(true)}>JSON report</button>
                  <button onClick={() => save(false)}>CSV summary</button>
                  <button
                    onClick={() => {
                      setExporting(false);
                      window.print();
                    }}
                  >
                    <Printer />
                    Print / PDF
                  </button>
                </div>
              )}
            </div>
          </div>
          <div
            ref={frame}
            className="frame"
            style={{
              gridTemplateColumns:
                "minmax(0," +
                split +
                "fr) 16px minmax(0," +
                (100 - split) +
                "fr)",
            }}
          >
            <section
              className="sheet editor"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                upload(e.dataTransfer.files[0]);
              }}
            >
              <div className="dochead">
                <h2>
                  <FileText />
                  Source text
                </h2>
                <div>
                  <button onClick={() => file.current?.click()}>
                    <FileUp />
                    Upload
                  </button>
                  <input
                    aria-label="Upload articles"
                    type="file"
                    hidden
                    ref={file}
                    accept=".txt,.md,.pdf,.docx,.csv,.json"
                    onChange={(e) => {
                      upload(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <button onClick={() => edit("")}>
                    <Trash2 />
                    Clear
                  </button>
                </div>
              </div>
              <div className="examples">
                <small>Fictional samples</small>
                {examples.map((s, i) => (
                  <button
                    key={i}
                    aria-pressed={sample === i}
                    onClick={() => {
                      edit(s);
                      setSample(i);
                      analyze([s]);
                    }}
                  >
                    {names[i]}
                  </button>
                ))}
              </div>
              <textarea
                id="article"
                aria-label="Article text"
                value={text}
                placeholder="Paste a headline and article, or drop a file here…"
                onChange={(e) => edit(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                    e.preventDefault();
                    analyze([text]);
                  }
                }}
              />
              <div className="editorFoot">
                <div>
                  <strong>{count.toLocaleString()} words</strong>
                  <span> · {Math.ceil(count / 220)} min read</span>
                  <p>
                    {text.length > MAX
                      ? "Shorten to 60,000 characters"
                      : "PDF, DOCX, TXT, MD, CSV, JSON · 8 MB"}
                  </p>
                </div>
                {busy ? (
                  <button className="outlined" onClick={cancel}>
                    Cancel
                  </button>
                ) : (
                  <button
                    className="primary"
                    disabled={!text.trim() || text.length > MAX}
                    onClick={() => analyze([text])}
                  >
                    Analyze <ArrowRight />
                  </button>
                )}
              </div>
            </section>
            <div
              tabIndex={0}
              className="grip"
              role="separator"
              aria-label="Resize editor"
              aria-orientation="vertical"
              aria-valuemin={34}
              aria-valuemax={66}
              aria-valuenow={split}
              onKeyDown={(e) => {
                if (["ArrowLeft", "ArrowRight", "Enter"].includes(e.key)) {
                  e.preventDefault();
                  size(
                    e.key === "Enter"
                      ? 49
                      : split + (e.key === "ArrowLeft" ? -4 : 4),
                  );
                }
              }}
              onDoubleClick={() => size(49)}
              onPointerDown={(e) =>
                e.currentTarget.setPointerCapture(e.pointerId)
              }
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  const b = frame.current!.getBoundingClientRect();
                  size((100 * (e.clientX - b.left - 8)) / (b.width - 16));
                }
              }}
            />
            <section className="sheet result">
              <div className="tabs">
                {tools.map((t) => (
                  <button
                    key={t}
                    aria-pressed={tab === t}
                    disabled={!r}
                    onClick={() => setTab(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div role="status">
                {busy ||
                  error ||
                  (!r ? "Edit the article, then select Analyze." : "")}
              </div>
              {r && state && (
                <>
                  <div className="pane" key={tab}>
                    {tab === "Overview" ? (
                      <Summary r={r} tab={setTab} />
                    ) : tab === "Language" ? (
                      <Language r={r} />
                    ) : tab === "Stability" ? (
                      <Stability r={r} />
                    ) : null}
                  </div>
                  <div hidden={tab !== "Evidence"}>
                    <Evidence r={r} />
                  </div>
                  <div hidden={tab !== "Compare"}>
                    <Compare
                      all={state.all}
                      docs={state.docs}
                      add={(extra) =>
                        analyze([...state.docs, ...extra], "Compare")
                      }
                    />
                  </div>
                </>
              )}
            </section>
          </div>
          <div className="under">
            <span>
              <ChartNoAxesColumn /> Archived accuracy
            </span>
            <span>
              ISOT <b>{pct(metrics.calibration.platt.accuracy)}</b>
            </span>
            <span>
              WELFake <b>{pct(metrics.ood.scores.accuracy)}</b>
            </span>
            <button onClick={() => setPage("Model lab")}>
              Why the gap? <ArrowUpRight />
            </button>
          </div>
        </div>
        {page === "Model lab" && <Lab />}
        {page === "Methods" && <Method />}
      </main>
      <footer>
        <span>ContextLedger · Kunal Datta</span>
        <a href="https://github.com/OMDATTA/fake-news-misinformation-detector">
          GitHub
        </a>
        <a href="./LICENSE.txt">Apache 2.0</a>
        <a href="./third-party.txt">Credits</a>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
