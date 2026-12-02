export const SESSION_STORAGE_KEY = "lawabidingai.session";
export const SESSION_EVENT = "lawabidingai:session-change";

export function publishSessionChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_STORAGE_KEY);
  publishSessionChange();
}

export function storeSession(raw: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SESSION_STORAGE_KEY, raw);
  publishSessionChange();
}
