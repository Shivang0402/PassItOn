export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function logout() {
  await api("auth/logout", "POST");
  location.replace("/pages/login.html");
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export async function api<T>(
  path: string,
  method = "GET",
  data?: object,
  signal?: AbortSignal,
): Promise<T> {
  const headers = new Headers();
  headers.set("X-PassItOn", "1");
  const body = data instanceof FormData ? data : JSON.stringify(data);
  if (typeof body === "string") headers.set("Content-Type", "application/json");
  const res = await fetch("/api/" + path, { method, headers, body, signal });
  // Public information pages can show member navigation when signed in.
  const publicProfile = path === "auth/me" && ["/pages/about.html", "/pages/privacy.html"].includes(location.pathname);
  if (res.status === 401 && path !== "auth/profile" && !publicProfile)
    location.replace("/pages/login.html");
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    const messages: Record<number, string> = {
      400: "Check the details you entered.",
      401: "Session expired. Sign in again.",
      403: "You don't have permission for this action.",
      404: "This record isn't available. Refresh to check its status.",
      409: "This changed recently. Refresh before trying again.",
    };
    throw new ApiError(res.status, error.message || messages[res.status] || "Request failed. Please try again.");
  }
  return res.json();
}
