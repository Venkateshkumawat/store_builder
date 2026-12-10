import StoreContentEditor from "./StoreContentEditor";
import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import ProductManager from "./ProductManager";

import StoreOrders from "./StoreOrders";

const defaultColour = "#15533e";

export default function StorePanel({ user }) {
  const [stores, setStores] = useState([]);
  const [contentStore, setContentStore] = useState(null);
  const [ordersStore, setOrdersStore] = useState(null);
  const [selectedStore, setSelectedStore] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [publishingId, setPublishingId] = useState(null);

  const [name, setName] = useState("");
  const [colour, setColour] = useState(defaultColour);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [listError, setListError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");

  const busy = saving || publishingId !== null;

  useEffect(() => {
    const myStores = query(
      collection(db, "stores"),
      where("ownerId", "==", user.uid)
    );

    return onSnapshot(
      myStores,
      (snapshot) => {
        const items = snapshot.docs.map((item) => ({
          ...item.data(),
          id: item.id,
        }));

        setStores(items);
        setLoading(false);
        setListError("");
      },
      (err) => {
        setListError(`Could not load your stores (${err.code}).`);
        setLoading(false);
      }
    );
  }, [user.uid]);

  function startEditing(store) {
    setEditingId(store.id);
    setName(store.name);
    setColour(store.colour);
    setSaveError("");
    setNotice("");
  }

  function resetForm() {
    setEditingId(null);
    setName("");
    setColour(defaultColour);
    setSaveError("");
    setNotice("");
  }

  async function saveStore(event) {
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
      if (editingId) {
        await updateDoc(doc(db, "stores", editingId), {
          name: storeName,
          colour,
        });
      } else {
        await addDoc(collection(db, "stores"), {
          name: storeName,
          colour,
          ownerId: user.uid,
          status: "draft",
          createdAt: serverTimestamp(),
        });
      }

      const message = editingId
        ? `Updated “${storeName}”.`
        : `Saved “${storeName}” as a draft.`;

      resetForm();
      setNotice(message);
    } catch (err) {
      setSaveError(`Could not save the store (${err.code}).`);
    } finally {
      setSaving(false);
    }
  }

  async function publishStore(store) {
    setSaveError("");
    setNotice("");
    setPublishingId(store.id);

    try {
      const merchant = auth.currentUser;

      if (!merchant) {
        throw new Error("Please sign in again.");
      }

      const token = await merchant.getIdToken();

      const response = await fetch("/api/publish-store", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ storeId: store.id }),
      });

      const contentType = response.headers.get("content-type") || "";

      if (!contentType.includes("application/json")) {
        throw new Error(
          "The publish API is unavailable. Check that api/publish-store.js is deployed on Vercel."
        );
      }

      const result = await response.json();

      if (!response.ok || result.status !== "published") {
        throw new Error(result.error || "Could not publish the store.");
      }

      setNotice(`Published “${store.name}”.`);
    } catch (err) {
      setSaveError(err.message || "Could not publish the store.");
    } finally {
      setPublishingId(null);
    }
  }

  if (contentStore) return <StoreContentEditor key={contentStore.id} store={contentStore} onBack={() => setContentStore(null)} />;
  if (ordersStore) return <StoreOrders store={ordersStore} onBack={() => setOrdersStore(null)} />;

  if (selectedStore) {
    return (
      <ProductManager
        key={selectedStore.id}
        store={selectedStore}
        onBack={() => setSelectedStore(null)}
      />
    );
  }

  return (
    <section className="store-panel store-overview" aria-labelledby="stores-heading">
      <div className="store-overview-list"><h2 id="stores-heading">Your stores</h2>

      {listError ? (
        <p className="form-error" role="alert">{listError}</p>
      ) : loading ? (
        <p className="muted">Loading your stores…</p>
      ) : stores.length === 0 ? (
        <p className="muted">Create your first draft below.</p>
      ) : (
        <ul className="store-list">
          {stores.map((store) => (
            <li key={store.id} className="workspace-store"><div className="store-identity">
              <span
                className="store-swatch"
                style={{ backgroundColor: store.colour }}
                aria-hidden="true"
              />

              <strong>{store.name}</strong>
              <span className="store-status" data-status={store.status}>{store.status}</span></div>
              <div className="store-actions">

              <button
                type="button"
                disabled={busy}
                onClick={() => startEditing(store)}
              >
                Edit store
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => setSelectedStore(store)}
              >
                Manage products
              </button>

              <button type="button" disabled={busy} onClick={() => setContentStore(store)}>Store info &amp; footer</button>
              <button type="button" onClick={() => setOrdersStore(store)}>Orders &amp; customers</button>
              {store.status === "published" && <a href={`/store/${store.id}`}>Open shop ↗</a>}

              {store.status === "draft" && (
                <button
                  type="button"
                  className="primary-button"
                  style={{ padding: "8px 16px", marginTop: 0 }}
                  disabled={busy}
                  onClick={() => publishStore(store)}
                >
                  {publishingId === store.id ? "Publishing…" : "Publish store"}
                </button>
              )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {saveError && <p className="form-error" role="alert">{saveError}</p>}
      <p role="status">{notice}</p></div>

      <form className="draft-form" onSubmit={saveStore}>
        <h3>{editingId ? "Edit store" : "Create a store"}</h3>

        <label htmlFor="store-name">Store name</label>
        <input
          id="store-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Amber Boutique"
          maxLength={60}
          disabled={busy}
          required
        />

        <label htmlFor="store-colour">Store colour</label>
        <input
          id="store-colour"
          type="color"
          value={colour}
          onChange={(event) => setColour(event.target.value)}
          disabled={busy}
        />

        <button className="primary-button" type="submit" disabled={busy}>
          {saving ? "Saving…" : editingId ? "Save changes" : "Save draft"}
        </button>

        {editingId && (
          <button type="button" onClick={resetForm} disabled={busy}>
            Cancel edit
          </button>
        )}
      </form>
    </section>
  );
}
