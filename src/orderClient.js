import { auth } from "./firebase";
const gbp = new Intl.NumberFormat("en-GB", { style:"currency", currency:"GBP" });
export const money = pence => gbp.format(pence / 100);
export async function orderRequest(storeId, method = "GET", body, merchant = false) {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error("Sign in to continue.");
  const result = await fetch("/api/orders?storeId=" + encodeURIComponent(storeId) + (merchant ? "&view=merchant" : ""), {
    method, headers: { Authorization: "Bearer " + token, "Content-Type":"application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await result.json();
  if (!result.ok) throw new Error(data.error || "Request failed.");
  return data;
}
