const BASE_URL = (typeof window !== "undefined" && window.widgetAPI?.backendBaseUrl) || "http://127.0.0.1:8000";

async function postJson(path, body) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.detail || `Request to ${path} failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return data;
}

/** FAST loop call - detection only. See config.js DETECTION_INTERVAL_MS. */
export function detectFace(imageBase64) {
  return postJson("/detect", { image: imageBase64 });
}

export function registerFace(name, imageBase64) {
  return postJson("/register", { name, image: imageBase64 });
}

/** SLOW loop call - detection + embedding + similarity match. See config.js RECOGNITION_INTERVAL_S. */
export function verifyFace(name, imageBase64) {
  return postJson("/verify", { name, image: imageBase64 });
}

export async function getUsers() {
  const res = await fetch(`${BASE_URL}/users`);
  if (!res.ok) throw new Error("Failed to load users");
  return res.json();
}
