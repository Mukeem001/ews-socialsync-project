import * as SecureStore from "expo-secure-store";

const backendBaseUrl = process.env.EXPO_PUBLIC_BACKEND_URL?.replace(/\/+$/, "");
const webApiBaseUrl = process.env.EXPO_PUBLIC_WEB_API_URL?.replace(/\/+$/, "");

export const authStorageKey = "socialsync-mobile-authenticated";
export const profileStorageKey = "socialsync-mobile-profile";

export function getBackendUrl(path: string) {
  if (!backendBaseUrl) {
    throw new Error(
      "Set EXPO_PUBLIC_BACKEND_URL in mobile/.env before connecting to SocialSync.",
    );
  }
  return `${backendBaseUrl}${path}`;
}

export function getWebApiUrl(path: string) {
  if (!webApiBaseUrl) {
    throw new Error(
      "Set EXPO_PUBLIC_WEB_API_URL in mobile/.env to enable AI media analysis.",
    );
  }
  return `${webApiBaseUrl}${path}`;
}

export async function apiRequest(
  path: string,
  init: RequestInit = {},
  clientProfileId: string | null = null,
) {
  const headers = new Headers(init.headers);
  headers.set("x-socialsync-client", "mobile");
  if (clientProfileId) {
    headers.set("x-client-profile-id", clientProfileId);
  }
  try {
    return await fetch(getBackendUrl(path), {
      ...init,
      headers,
      credentials: "include",
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        "Cannot reach the SocialSync backend. Check mobile/.env, that the backend is running, and that your device trusts its HTTPS certificate.",
      );
    }
    throw error;
  }
}

export async function responseError(response: Response) {
  const payload: unknown = await response.json().catch(() => null);
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "string"
  ) {
    return payload.error;
  }
  return `Request failed (${response.status}).`;
}

export async function storeAuthenticated(value: boolean) {
  if (value) {
    await SecureStore.setItemAsync(authStorageKey, "true");
  } else {
    await SecureStore.deleteItemAsync(authStorageKey);
    await SecureStore.deleteItemAsync(profileStorageKey);
  }
}

export function getStoredAuthentication() {
  return SecureStore.getItemAsync(authStorageKey);
}

export async function getStoredProfileId() {
  return SecureStore.getItemAsync(profileStorageKey);
}

export async function storeProfileId(value: string | null) {
  if (value) {
    await SecureStore.setItemAsync(profileStorageKey, value);
  } else {
    await SecureStore.deleteItemAsync(profileStorageKey);
  }
}
