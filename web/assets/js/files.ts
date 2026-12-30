import Papa from "papaparse";
export async function readDocuments(file: File) {
  if (file.size > 8 * 1024 * 1024) throw Error("Choose a file up to 8 MB.");
  const ext = file.name.split(".").pop()?.toLowerCase();
  let rows: unknown[] = [];
  if (ext === "pdf") {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = new URL(
      "./pdf.worker.min.mjs",
      document.baseURI,
    ).href;
    const doc = await pdf.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
    }).promise;
    try {
      if (doc.numPages > 60) throw Error("Use a PDF of 60 pages or fewer.");
      const pages = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const p = await doc.getPage(i);
        pages.push(
          (await p.getTextContent()).items
            .map((item) =>
              "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
            )
            .join(""),
        );
      }
      rows = [pages.join("\n")];
    } finally {
      await doc.destroy();
    }
  } else if (ext === "docx") {
    const mammoth = (await import("mammoth")).default;
    rows = [
      (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() }))
        .value,
    ];
  } else if (ext === "csv") {
    const parsed = Papa.parse<{ text: string }>(await file.text(), {
      delimiter: ",",
      header: true,
      skipEmptyLines: true,
    });
    if (parsed.errors.length)
      throw Error("Check CSV headings and quoted fields.");
    rows = parsed.data.map((x) => x.text);
  } else if (ext === "json") {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data)) throw Error("Use a JSON array.");
    rows = data.map((x) => (typeof x === "string" ? x : x?.text));
  } else if (ext === "txt" || ext === "md") rows = [await file.text()];
  else throw Error("Choose PDF, DOCX, TXT, Markdown, CSV or JSON.");
  if (
    !rows.length ||
    rows.length > 8 ||
    rows.some((x) => typeof x !== "string" || !x.trim() || x.length > 60000)
  )
    throw Error(
      "Use 1–8 text articles up to 60,000 characters each. CSV needs a text column. Scans require OCR.",
    );
  return rows as string[];
}
export function download(name: string, raw: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([raw], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
