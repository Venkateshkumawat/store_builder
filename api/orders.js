import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!["GET", "POST", "PATCH"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST, PATCH");
    return res.status(405).json({ error: "Unsupported method." });
  }
  try {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) fail(401, "Sign in to continue.");
    const app = getApps()[0] || initializeApp({
      credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)),
    });
    const user = await getAuth(app).verifyIdToken(token).catch(() => fail(401, "Please sign in again."));
    const id = req.query.storeId;
    if (!/^[a-zA-Z0-9]{20}$/.test(id || "")) fail(400, "Choose a valid store.");
    const db = getFirestore(app);
    const store = db.collection("stores").doc(id);
    const orders = store.collection("orders");
    if (req.method === "POST") {
      const { items, requestId, name } = req.body || {};
      if (typeof name !== "string" || !name.trim() || name.length > 80 || !user.email ||
          !/^[a-f0-9-]{36}$/i.test(requestId || "") || !Array.isArray(items) ||
          !items.length || items.length > 30) fail(400, "Check your bag and contact name.");
      const seen = new Set();
      for (const item of items) {
        if (!item || !/^[a-zA-Z0-9]{20}$/.test(item.id) || seen.has(item.id) ||
            !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20)
          fail(400, "Check the product quantities.");
        seen.add(item.id);
      }
      const order = orders.doc(requestId);
      const receipt = await db.runTransaction(async tx => {
        const existing = await tx.get(order);
        if (existing.exists) {
          if (existing.get("uid") !== user.uid) fail(409, "Please start a new order.");
          return { id: order.id, total: existing.get("total") };
        }
        if ((await tx.get(store)).get("status") !== "published") fail(404, "Store unavailable.");
        const docs = await tx.getAll(...items.map(i => store.collection("products").doc(i.id)));
        let total = 0;
        const lines = docs.map((p, i) => {
          if (!p.exists || p.get("priceInPence") !== items[i].unitPrice)
            fail(409, "The catalogue changed. Refresh and review your bag.");
          const price = p.get("priceInPence");
          if (!Number.isSafeInteger(price) || price < 0) fail(400, "Invalid product price.");
          total += price * items[i].quantity;
          return { name: p.get("name"), quantity: items[i].quantity, price, id: p.id };
        });
        if (!Number.isSafeInteger(total)) fail(400, "Invalid order total.");
        tx.create(order, { uid: user.uid, email: user.email, name: name.trim(), lines,
          total, status: "Received", payment: "Pay on collection", createdAt: Date.now() });
        return { id: order.id, total };
      });
      return res.status(200).json(receipt);
    }
    const owner = (await store.get()).get("ownerId") === user.uid;
    if (req.method === "PATCH") {
      if (!owner) fail(403, "Store owner access required.");
      const { orderId, status } = req.body || {};
      if (!/^[a-f0-9-]{36}$/i.test(orderId || "") || !["Ready", "Collected", "Cancelled"].includes(status))
        fail(400, "Invalid order update.");
      await db.runTransaction(async tx => {
        const ref = orders.doc(orderId);
        const previous = (await tx.get(ref)).get("status");
        if (previous === status) return;
        const allowed = { Received: ["Ready","Cancelled"], Ready: ["Collected","Cancelled"] };
        if (!allowed[previous]?.includes(status)) fail(409, "Refresh to see the current status.");
        tx.update(ref, { status });
      });
      return res.status(200).json({ status });
    }
    const merchantView = req.query.view === "merchant";
    if (merchantView && !owner) fail(403, "Store owner access required.");
    const records = await (merchantView ? orders : orders.where("uid","==",user.uid)).get();
    return res.status(200).json({ orders: records.docs.map(d => ({ ...d.data(), id:d.id }))
      .sort((a,b) => b.createdAt-a.createdAt) });
  } catch (err) {
    if (!err.status) console.error("Order request failed", err.code || err.name);
    return res.status(err.status || 500).json({ error: err.status ? err.message : "Could not process the order." });
  }
}
