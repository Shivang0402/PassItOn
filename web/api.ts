// "export" makes this type available to other files with import type.
export type Profile = { id: string; name: string; email: string };
export type Listing = {
  _id: string;
  title: string;
  description: string;
  price: number;
  imageUrl: string;
  owner: string;
  ownerName: string;
  // Optional because available listings have no claimant.
  claimedByName?: string;
  // A union (|) limits status to these three strings.
  status: "available" | "claimed" | "received";
};

export const tokenKey = "passiton_token";
export function logout() {
  localStorage.removeItem(tokenKey);
  location.replace("/pages/login.html");
}

// Anything can be thrown. instanceof checks that we can read .message safely.
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

// T stands for the response the caller expects. For example, api<Profile>
// returns a Promise<Profile>. After await, the result has type Profile.
// This tells the compiler what to expect. It does not validate the server response.
export async function api<T>(
  path: string,
  method = "GET",
  data?: object,
  signal?: AbortSignal
): Promise<T> {
  const headers = new Headers();
  const token = localStorage.getItem(tokenKey);
  const publicForm = path === "auth/login" || path === "auth/register";
  if (token && !publicForm) headers.set("Authorization", "Bearer " + token);
  const body = data instanceof FormData ? data : JSON.stringify(data);
  if (typeof body === "string") headers.set("Content-Type", "application/json");
  const res = await fetch("/api/" + path, { method, headers, body, signal });
  if (res.status === 401 && !publicForm) logout();
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.message || "Request failed. Please try again.");
  }
  return res.json();
}
