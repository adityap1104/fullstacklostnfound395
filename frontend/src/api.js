const API = (import.meta.env.VITE_API_URL || (
  import.meta.env.DEV ? "http://localhost:5000/api" : "/api"
)).replace(/\/+$/, "");
export const getToken = () => localStorage.getItem("findly_token");
export async function request(path, options = {}) {
  const isAuthEndpoint = path.startsWith("/auth/");
  const token = isAuthEndpoint ? null : getToken();
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || "Something went wrong.");
    error.status = response.status;
    throw error;
  }
  return data;
}
