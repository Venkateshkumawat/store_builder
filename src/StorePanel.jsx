import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  onSnapshot,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "./firebase";

export default function StorePanel({ user }) {
  const [name, setName] = useState("");
  const [colour, setColour] = useState("#15533e");
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [listError, setListError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const myStores = query(
      collection(db, "stores"),
      where("ownerId", "==", user.uid)
    );

    return onSnapshot(
      myStores,
      (snapshot) => {
        setStores(snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id })));
        setLoading(false);
        setListError("");
      },
      (err) => {
        setListError(`Could not load your stores (${err.code}).`);
        setLoading(false);
      }
    );
  }, [user.uid]);

  async function saveDraft(event) {
    event.preventDefault();
    setSaveError("");
    setNotice("");

    const storeName = name.trim();
    if (!storeName) {
      setSaveError("Enter a store name.");
      return;
    }

    setSaving(true);
    try {
      await addDoc(collection(db, "stores"), {
        name: storeName,
        colour,
        ownerId: user.uid,
        status: "draft",
        createdAt: serverTimestamp(),
      });
      setName("");
      setNotice(`Saved “${storeName}” as a draft.`);
    } catch (err) {
      setSaveError(`Could not save the draft (${err.code}).`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="store-panel" aria-labelledby="stores-heading">
      <h2 id="stores-heading">Your stores</h2>

      {listError ? (
        <p className="form-error" role="alert">{listError}</p>
      ) : loading ? (
        <p className="muted">Loading your stores…</p>
      ) : stores.length === 0 ? (
        <p className="muted">Create your first draft below.</p>
      ) : (
        <ul className="store-list">
          {stores.map((store) => (
            <li key={store.id}>
              <span
                className="store-swatch"
                style={{ backgroundColor: store.colour }}
                aria-hidden="true"
              />
              <strong>{store.name}</strong>
              <span className="store-status">{store.status}</span>
            </li>
          ))}
        </ul>
      )}

      <form className="draft-form" onSubmit={saveDraft}>
        <h3>Create a store</h3>

        <label htmlFor="store-name">Store name</label>
        <input
          id="store-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Demo Boutique"
          maxLength={60}
          required
        />

        <label htmlFor="store-colour">Store colour</label>
        <input
          id="store-colour"
          type="color"
          value={colour}
          onChange={(event) => setColour(event.target.value)}
        />

        <button className="primary-button" type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save draft"}
        </button>

        {saveError && <p className="form-error" role="alert">{saveError}</p>}
        <p role="status">{notice}</p>
      </form>
    </section>
  );
}