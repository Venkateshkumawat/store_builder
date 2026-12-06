import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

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
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Use POST to publish a store." });
  }

  const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) {
    return res.status(401).json({ error: "Sign in to publish your store." });
  }

  const storeId = req.body?.storeId;
  // The dashboard uses addDoc(), which generates 20-character store IDs.
  if (typeof storeId !== "string" || !/^[A-Za-z0-9]{20}$/.test(storeId)) {
    return res.status(400).json({ error: "A valid store ID is required." });
  }

  try {
    const app = getAdminApp();
    const merchant = await getAuth(app).verifyIdToken(token);
    const db = getFirestore(app);
    const storeRef = db.collection("stores").doc(storeId);

    const result = await db.runTransaction(async (transaction) => {
      const store = await transaction.get(storeRef);

      if (!store.exists || store.get("ownerId") !== merchant.uid) {
        return { status: 403, error: "You can only publish your own store." };
      }

      if (store.get("status") === "published") {
        return { status: 200 };
      }

      const products = await transaction.get(
        storeRef.collection("products").limit(1)
      );

      if (products.empty) {
        return { status: 400, error: "Add a product before publishing." };
      }

      transaction.update(storeRef, {
        status: "published",
        publishedAt: FieldValue.serverTimestamp(),
      });

      return { status: 200 };
    });

    if (result.error) {
      return res.status(result.status).json({ error: result.error });
    }

    return res.status(200).json({
      status: "published",
      path: `/store/${storeId}`,
    });
  } catch (err) {
    if (
      err.code === "auth/id-token-expired" ||
      err.code === "auth/invalid-id-token" ||
      err.code === "auth/argument-error"
    ) {
      return res.status(401).json({ error: "Please sign in again." });
    }

    console.error("Store publish failed:", err.code || err.name);
    return res.status(500).json({ error: "Could not publish the store." });
  }
}