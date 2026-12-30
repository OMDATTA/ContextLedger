import { Detector } from "./model.js";
import { review } from "./analysis.js";
let detector;
self.onmessage = async ({ data }) => {
  try {
    if (!detector) {
      const res = await fetch("./data/model.json");
      if (!res.ok) throw Error("Model unavailable. Refresh and retry.");
      detector = new Detector(await res.json());
    }
    const results = [];
    for (const [i, text] of data.entries()) {
      const result = review(detector, text);
      if (i > 0) {
        delete result.marks;
        delete result.ling;
        delete result.terms;
      }
      results.push(result);
      self.postMessage({ progress: i + 1 });
    }
    self.postMessage({ results });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
