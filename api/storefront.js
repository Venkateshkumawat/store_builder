import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

function getAdminApp() {
  if (getApps().length > 0) return getApps()[0];

  const credentials = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!credentials) {
    throw new Error("Firebase server credentials are missing.");
  }

  return initializeApp({
    credential: cert(JSON.parse(credentials)),
  });
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Use GET to view a storefront." });
  }

  const id = req.query.id;

  if (typeof id !== "string" || !/^[A-Za-z0-9]{20}$/.test(id)) {
    return res.status(400).json({ error: "A valid store ID is required." });
  }

  res.setHeader("Cache-Control", "no-store");

  try {
    const db = getFirestore(getAdminApp());
    const storeRef = db.collection("stores").doc(id);
    const store = await storeRef.get();

    if (!store.exists || store.get("status") !== "published") {
      return res.status(404).json({ error: "Storefront unavailable." });
    }

    const [snapshot, settings] = await Promise.all([
      storeRef.collection("products").get(),
      storeRef.collection("settings").doc("content").get(),
    ]);

    const products = snapshot.docs.map((item) => ({
      id: item.id,
      name: item.get("name"),
      priceInPence: item.get("priceInPence"),
      imageUrl: item.get("imageUrl") || "",
    }));

    return res.status(200).json({
      name: store.get("name"),
      colour: store.get("colour"),
      products,
      content: settings.get("content") || null,
    });
  } catch (err) {
    console.error("Storefront read failed:", err.code || err.name);
    return res.status(500).json({ error: "Could not load the storefront." });
  }
}