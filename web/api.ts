export type Profile = { id: string; name: string; email: string };
export type Listing = {
  _id: string;
  title: string;
  description: string;
  price: number;
  imageUrl: string;
  owner: string;
  ownerName: string;
  claimedByName?: string;
  status: "available" | "claimed" | "received";
};

export const tokenKey = "passiton_token";
export function logout() {
  localStorage.removeItem(tokenKey);
  location.replace("/pages/login.html");
}

export async function api<T>(path: string, method = "GET", data?: FormData | object, signal?: AbortSignal): Promise<T> {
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
