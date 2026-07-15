import numpy as np

from app.recognition.matcher import cosine_similarity, is_match


def test_cosine_similarity_identical_vectors():
    v = np.array([1.0, 2.0, 3.0], dtype=np.float32)
    assert abs(cosine_similarity(v, v) - 1.0) < 1e-6


def test_cosine_similarity_orthogonal_vectors():
    a = np.array([1.0, 0.0], dtype=np.float32)
    b = np.array([0.0, 1.0], dtype=np.float32)
    assert abs(cosine_similarity(a, b)) < 1e-6


def test_is_match_respects_threshold():
    a = np.array([1.0, 0.0], dtype=np.float32)
    b = np.array([0.9, 0.1], dtype=np.float32)
    matched, score = is_match(a, b, threshold=0.999)
    assert matched is False
    matched, score = is_match(a, b, threshold=0.5)
    assert matched is True
