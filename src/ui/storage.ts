/** Saved on this device only. Private browsing can block storage, so nothing here may throw. */
const KEY = "snow-contest";

export interface Saved {
  best: number;
  muted: boolean;
}

export function load(): Saved {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Saved>;
    return { best: Number.isFinite(data.best) ? data.best! : 0, muted: data.muted === true };
  } catch {
    return { best: 0, muted: false };
  }
}

export function save(saved: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // The game still works; the score just won't be remembered.
  }
}
