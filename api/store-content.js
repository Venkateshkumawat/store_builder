import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

function invalid(message) {
  throw Object.assign(new Error(message), { status: 400 });
}

function text(value, limit, required = false) {
  if (typeof value !== "string" || value.length > limit || (required && !value.trim())) {
    invalid("Check the required fields and text lengths.");
  }
  return value.trim();
}

function list(value, limit) {
  if (!Array.isArray(value) || value.length > limit || value.some(v => !v || typeof v !== "object")) {
    invalid("Check the number of entries.");
  }
  return value;
}

function url(value) {
  const link = text(value, 2048, true);
  if (!URL.canParse(link) || new URL(link).protocol !== "https:") invalid("Use a full HTTPS link.");
  return link;
}

function validate(data) {
  if (!data || typeof data !== "object") invalid("Missing store content.");
  return {
    info: text(data.info, 1000),
    about: text(data.about, 4000),
    trusted: text(data.trusted, 500),
    photos: list(data.photos, 3).map(photo => ({
      url: url(photo.url), alt: text(photo.alt, 150, true)
    })),
    groups: list(data.groups, 8).map(group => ({
      name: text(group.name, 60, true),
      pages: list(group.pages, 15).map(page => ({
        title: text(page.title, 80, true), body: text(page.body, 5000, true)
      }))
    })),
    socials: list(data.socials, 12).map(item => ({
      network: text(item.network, 40, true), url: url(item.url)
    }))
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!["GET", "PUT"].includes(req.method)) {
    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ error: "Use GET or PUT." });
  }
  try {
    const id = req.query.id;
    if (typeof id !== "string" || !/^[a-zA-Z0-9]{20}$/.test(id)) invalid("Invalid store.");
    const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) return res.status(401).json({ error: "Please sign in." });
    const app = getApps()[0] || initializeApp({
      credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON))
    });
    const user = await getAuth(app).verifyIdToken(token).catch(() => null);
    if (!user) return res.status(401).json({ error: "Please sign in again." });
    const db = getFirestore(app);
    const shop = db.collection("stores").doc(id);
    const ref = shop.collection("settings").doc("content");
    const result = await db.runTransaction(async tx => {
      const store = await tx.get(shop);
      if (req.method === "GET" && req.query.view === "access") {
        return { canEdit: store.exists && store.get("ownerId") === user.uid };
      }
      if (store.get("ownerId") !== user.uid) {
        throw Object.assign(new Error("Store owner access required."), { status: 403 });
      }
      const current = await tx.get(ref);
      const revision = current.get("revision") || 0;
      if (req.method === "GET") return { revision, content: current.get("content") || null };
      if (req.body?.revision !== revision) {
        throw Object.assign(new Error("This store changed elsewhere. Copy your edits and reopen the editor."), { status: 409 });
      }
      const content = validate(req.body.content);
      if (Buffer.byteLength(JSON.stringify(content)) > 750000) invalid("Please shorten the page content.");
      const next = { content, revision: revision + 1 };
      tx.set(ref, next);
      return next;
    });
    return res.status(200).json(result);
  } catch (error) {
    if ([400, 403, 409].includes(error.status)) return res.status(error.status).json({ error: error.message });
    return res.status(500).json({ error: "Store content could not be processed. Please retry." });
  }
}
