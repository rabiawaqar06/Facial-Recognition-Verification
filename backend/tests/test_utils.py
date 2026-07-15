import numpy as np

from app.detection.utils import check_face_count, resize_for_inference, scale_bbox


def test_check_face_count():
    assert check_face_count([]) == "none"
    assert check_face_count([1]) == "ok"
    assert check_face_count([1, 2]) == "multiple"


def test_resize_for_inference_downscales_large_frame():
    frame = np.zeros((1080, 1920, 3), dtype=np.uint8)
    resized, scale = resize_for_inference(frame)
    assert max(resized.shape[:2]) <= 480
    assert scale < 1.0


def test_resize_for_inference_leaves_small_frame_alone():
    frame = np.zeros((240, 320, 3), dtype=np.uint8)
    resized, scale = resize_for_inference(frame)
    assert resized.shape == frame.shape
    assert scale == 1.0


def test_scale_bbox_roundtrip():
    original_box = (100, 100, 200, 200)
    scale = 0.5
    scaled_down = tuple(int(v * scale) for v in original_box)
    restored = scale_bbox(scaled_down, scale)
    assert restored == original_box
