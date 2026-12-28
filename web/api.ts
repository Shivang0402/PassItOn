// "export" makes this type available to other files with import type.
export type Profile = { id: string; name: string; email: string; college: string; course: string; graduationYear: number; verificationStatus: string };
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

localStorage.removeItem("passiton_token");
export async function logout() {
  await api("auth/logout", "POST");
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
  headers.set("X-PassItOn", "1");
  const body = data instanceof FormData ? data : JSON.stringify(data);
  if (typeof body === "string") headers.set("Content-Type", "application/json");
  const res = await fetch("/api/" + path, { method, headers, body, signal });
  if (res.status === 401 && !["auth/profile", "auth/colleges"].includes(path)) location.replace("/pages/login.html");
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.message || "Request failed. Please try again.");
  }
  return res.json();
}
