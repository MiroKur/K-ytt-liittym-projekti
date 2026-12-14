import { api, snapshot } from "../services/session";
import { useEffect, useState } from "react";
import { readBackup, deleteBackup } from "../services/backup";

async function request(path = "", method = "GET", owner, body, signal) {
  const response = await api("/api/favorites" + path, {
    method,
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(20000)])
      : AbortSignal.timeout(20000),
    headers: {
      ...(owner && { "X-RecipeBox-Owner": owner }),
      ...(body && { "Content-Type": "application/json" }),
    },
    body: body && JSON.stringify(body),
  });
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok || !data) throw new Error();
  return data;
}

async function load(backup, signal) {
  const data = await request(
    backup.digest ? "?backup=" + backup.digest : "",
    "GET",
    undefined,
    undefined,
    signal,
  );
  if (!data.owner || !Array.isArray(data.items)) throw new Error();
  return data;
}

const guestKey = "recipebox.guest.favorites";
function guestItems() {
  const items = JSON.parse(localStorage.getItem(guestKey) ?? "[]");
  if (
    !Array.isArray(items) ||
    items.some(
      (item) =>
        typeof item?.id !== "string" ||
        typeof item.name !== "string" ||
        typeof item.image !== "string",
    )
  )
    throw Error();
  return items;
}
export function useFavorites() {
  const guest = snapshot().profile?.role === "guest";
  const [backup, setBackup] = useState({});
  const [collection, setCollection] = useState(null);
  const [busy, setBusy] = useState(true);
  const [warning, setWarning] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      setBusy(true);
      setWarning("");
      try {
        if (guest) {
          setCollection({ items: guestItems() });
          return;
        }
        const local = await readBackup();
        if (controller.signal.aborted) return;
        const data = await load(local, controller.signal);
        if (!controller.signal.aborted) {
          setBackup(local);
          setCollection(data);
        }
      } catch {
        if (!controller.signal.aborted) {
          setCollection(null);
          setWarning(
            "Suosikkeja ei voitu ladata. Tarkista yhteys ja kirjautuminen.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    refresh();
    return () => controller.abort();
  }, [attempt]);

  const items = collection?.items || [];
  const has = (id) => items.some((item) => item.id === id);
  const confirmed = (data) =>
    data.imported &&
    backup.items.every((item) =>
      data.items.some((saved) => saved.id === item.id),
    );

  async function toggle({ id, name, image }) {
    if (busy || !collection) return;
    setBusy(true);
    setWarning("");
    try {
      if (guest) {
        const saved = guestItems();
        const exists = saved.some((item) => item.id === id);
        const next = exists
          ? saved.filter((item) => item.id !== id)
          : [...saved, { id, name, image: image || "" }];
        localStorage.setItem(guestKey, JSON.stringify(next));
        setCollection({ items: next });
        setAnnouncement(
          name +
            (exists ? " poistettu suosikeista." : " lisätty suosikkeihin."),
        );
        return;
      }
      const exists = has(id);
      if (exists) await request("/" + id, "DELETE", collection.owner);
      else await request("", "POST", collection.owner, { id, name, image });
      setCollection({
        ...collection,
        items: exists
          ? items.filter((item) => item.id !== id)
          : [...items, { id, name, image }],
      });
      setAnnouncement(
        name + (exists ? " poistettu suosikeista." : " lisätty suosikkeihin."),
      );
    } catch {
      setWarning(
        "Suosikin muutosta ei voitu vahvistaa. Päivitä sivu ja tarkista kirjautuminen.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function migrate(remove) {
    if (busy || !collection || !backup.digest) return;
    setBusy(true);
    setWarning("");
    try {
      if (!remove)
        await request("/import", "POST", collection.owner, {
          items: backup.items,
          digest: backup.digest,
        });
      const data = await load(backup);
      if (data.owner !== collection.owner || !confirmed(data))
        throw new Error();
      setCollection(data);
      if (remove) {
        deleteBackup(backup.raw);
        setBackup({});
        setAnnouncement("Selaimen varmuuskopio poistettu.");
      } else
        setAnnouncement("Tuonti vahvistettu. Varmuuskopio on yhä selaimessa.");
    } catch {
      setWarning(
        "Tuontia tai varmuuskopion poistoa ei voitu vahvistaa. Päivitä sivu ja tarkista suosikit.",
      );
    } finally {
      setBusy(false);
    }
  }
  return {
    items,
    has,
    toggle,
    busy,
    guest,
    ready: Boolean(collection),
    google: collection?.google,
    warning: warning || backup.warning,
    announcement,
    retry: () => retry((n) => n + 1),
    backupCount: backup.items?.length || 0,
    imported: collection?.imported,
    canDelete: Boolean(backup.digest && collection && confirmed(collection)),
    importBackup: () => migrate(false),
    removeBackup: () => migrate(true),
  };
}
