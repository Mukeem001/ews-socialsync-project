export const selectedClientProfileStorageKey =
  "socialsync-selected-client-profile";

export function getSelectedClientProfileId() {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(selectedClientProfileStorageKey);
}

export function fetchForSelectedClient(
  input: RequestInfo | URL,
  init: RequestInit = {},
) {
  const headers = new Headers(init.headers);
  const clientProfileId = getSelectedClientProfileId();
  if (clientProfileId) {
    headers.set("x-client-profile-id", clientProfileId);
  } else {
    headers.delete("x-client-profile-id");
  }
  return fetch(input, { ...init, headers });
}
