"""CPU inference. Only retained frames are re-encoded and stored."""
import ast
import os
from functools import lru_cache
from pathlib import Path
from threading import Lock

os.environ.setdefault("OPENCV_IO_MAX_IMAGE_PIXELS", "18000000")
import cv2
import numpy as np
import onnxruntime as ort
from fastapi import HTTPException

MODELS = Path(__file__).parent / "models"
LOCK = Lock()
LABELS = {
    "potholes": ("Pothole", "pothole in the road surface"),
    "pothole": ("Pothole", "pothole in the road surface"),
    "cracks": ("Other Hazard", "crack in the pavement"),
    "open_manhole": ("Other Hazard", "uncovered manhole"),
    "roadblock": ("Roadblock", "obstruction on the road"),
    "fallen_tree": ("Roadblock", "fallen tree across the road"),
    "accident": ("Accident", "vehicle collision"),
    "car accident": ("Accident", "vehicle collision"),
    "car-bike accident": ("Accident", "collision involving a car and bike"),
    "car-car accident": ("Accident", "collision between cars"),
}


@lru_cache(maxsize=3)
def load(name):
    options = ort.SessionOptions()
    options.intra_op_num_threads = 3
    session = ort.InferenceSession(str(MODELS/name), options, providers=["CPUExecutionProvider"])
    inp = session.get_inputs()[0]
    labels = ast.literal_eval(session.get_modelmeta().custom_metadata_map["names"])
    return session, inp.name, inp.shape[2], labels


def predict(image, name):
    session, key, size, labels = load(name)
    h, w = image.shape[:2]
    scale = size / max(h, w)
    nw, nh = max(1, round(w*scale)), max(1, round(h*scale))
    canvas = np.full((size, size, 3), 114, dtype=np.uint8)
    y, x = (size-nh)//2, (size-nw)//2
    canvas[y:y+nh, x:x+nw] = cv2.resize(image, (nw, nh))
    tensor = canvas[:, :, ::-1].transpose(2, 0, 1)[None].astype(np.float32) / 255
    output = session.run(None, {key: tensor})[0][0]
    if output.shape[0] != 4 + len(labels):
        raise ValueError("Expected YOLO detection output without NMS")
    scores = output[4:]
    for idx, label in labels.items():
        label = label.lower()
        if label not in LABELS:
            continue
        i = int(scores[idx].argmax())
        score = float(scores[idx, i])
        cx, cy, bw, bh = output[:4, i]
        if (0.60 <= score <= 1 and idx == scores[:, i].argmax()
                and x <= cx < x+nw and y <= cy < y+nh and min(bw,bh) >= 5):
            yield score, label


def analyze(raw, detect=True):
    if not raw.startswith(b"\xff\xd8"):
        raise HTTPException(422, "Use a JPEG camera image.")
    if not LOCK.acquire(timeout=4):
        raise HTTPException(429, "Detector busy. Try again.")
    try:
        try:
            frame = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
        except cv2.error:
            frame = None
        if frame is None or min(frame.shape[:2]) < 96:
            raise HTTPException(422, "Image too small or unreadable.")
        if max(frame.shape[:2]) > 1600:
            scale = 1600 / max(frame.shape[:2])
            frame = cv2.resize(frame, None, fx=scale, fy=scale)
        files = ["hazards.onnx", "crash.onnx"]
        if not detect:
            files = []
        if detect and (MODELS/"custom.onnx").exists():
            files.append("custom.onnx")
        try:
            score, label = max((p for file in files for p in predict(frame, file)), default=(None,None))
        except Exception as exc:
            raise HTTPException(503, "Detector unavailable. Use manual reporting.") from exc
        kind, detail = LABELS.get(label, ("Other Hazard", ""))
        description = f"Possible {detail}. Check the road conditions and confirm the location." if label else ""
        return kind, description, score, label, cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 86])[1].tobytes()
    finally:
        LOCK.release()
