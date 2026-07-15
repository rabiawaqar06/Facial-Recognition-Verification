"""Cosine similarity matching between two face embeddings."""

import numpy as np

from app.config import SIMILARITY_THRESHOLD


def cosine_similarity(a: np.ndarray, b: np.ndarray) -> float:
    a = a.astype(np.float64, copy=False)
    b = b.astype(np.float64, copy=False)
    denom = np.linalg.norm(a) * np.linalg.norm(b)
    if denom == 0.0:
        return 0.0
    return float(np.dot(a, b) / denom)


def is_match(embedding: np.ndarray, reference: np.ndarray, threshold: float = SIMILARITY_THRESHOLD) -> tuple[bool, float]:
    score = cosine_similarity(embedding, reference)
    return score >= threshold, score
