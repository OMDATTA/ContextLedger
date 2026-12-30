"""Dataset preparation helpers, independent of Hugging Face downloads."""

import re
from hashlib import sha256

import numpy as np
from datasketch import MinHash, MinHashLSH
from sklearn.model_selection import train_test_split


def unique_articles(texts, reference=()):
    """Filter exact duplicates and verify LSH candidates by five-word Jaccard."""
    index = MinHashLSH(threshold=0.72, num_perm=64)
    known, originals = set(), []

    def shingles(s):
        return {" ".join(s[i : i + 5]) for i in range(len(s) - 4)} or {" ".join(s)}

    def add(text):
        tokens = re.findall("[a-z0-9]+", text.lower())
        key = sha256(" ".join(tokens).encode()).digest()
        if key in known:
            return False
        known.add(key)
        grams = shingles(tokens)
        signature = MinHash(num_perm=64)
        signature.update_batch([g.encode() for g in grams])
        for i in index.query(signature):
            other = shingles(originals[i])
            if len(grams & other) >= 0.85 * len(grams | other):
                return False
        index.insert(len(originals), signature)
        originals.append(tokens)
        return True

    for text in reference:
        add(text)
    return np.array([add(s) for s in texts], dtype=bool)


def partition(df, seed):
    frame = df.reset_index(drop=True).copy()
    train, rest = train_test_split(
        frame, test_size=0.35, stratify=frame.y, random_state=seed
    )
    valid, rest = train_test_split(
        rest, test_size=5 / 7, stratify=rest.y, random_state=seed
    )
    cal, test = train_test_split(
        rest, test_size=0.6, stratify=rest.y, random_state=seed
    )
    for name, rows in (
        ("train", train),
        ("validation", valid),
        ("cal", cal),
        ("test", test),
    ):
        frame.loc[rows.index, "split"] = name
    return frame
