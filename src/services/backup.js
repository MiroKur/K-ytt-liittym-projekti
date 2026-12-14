const KEY = "recipebox.favorites.v1";

export async function readBackup() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return {};
    const items = JSON.parse(raw);
    if (
      !Array.isArray(items) ||
      items.some(
        (item) =>
          !item ||
          typeof item.id !== "string" ||
          !/^\d+$/.test(item.id) ||
          typeof item.name !== "string" ||
          !item.name.trim() ||
          (item.image !== undefined && typeof item.image !== "string"),
      )
    )
      throw new Error();
    if (!items.length) return {};
    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(raw),
    );
    const digest = Array.from(new Uint8Array(hash), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    return {
      raw,
      digest,
      items: [...new Map(items.map((item) => [item.id, item])).values()],
    };
  } catch {
    return {
      warning:
        "Tallennettuja suosikkeja ei voitu lukea selaimesta. Palvelimen suosikit toimivat erikseen.",
    };
  }
}

export function deleteBackup(expected) {
  if (localStorage.getItem(KEY) !== expected)
    throw new Error("Varmuuskopio muuttui");
  localStorage.removeItem(KEY);
}
