# ContextLedger

ContextLedger scores how closely an English article resembles writing from sources flagged in the ISOT news dataset. It runs the classifier in your browser and shows which phrases and writing habits influence the score.

ISOT labels come from publishers. A high score can reflect formatting alone. The Stability view lets you test that weakness before drawing conclusions about a story.

**Try it.** Select **Wire report**, then **Stability**. The fictional water mains report scores **0.06%** with model v1. Change only the casing and the **Uppercase** row reads **99.96%**. The proposed budget stays the same.

## Local preview

With Node.js 22 or newer and Python 3 installed, run

```sh
npm ci
npm run build
npm run preview
```

Open [localhost:8000](http://127.0.0.1:8000). This static preview excludes the optional Wikipedia search API.

[Model card](docs/MODEL_CARD.md) · [Apache 2.0](LICENSE)
