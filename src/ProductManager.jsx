import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  updateDoc,
} from "firebase/firestore";
import { db } from "./firebase";

const emptyForm = { name: "", price: "", imageUrl: "" };

const currency = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
});

export default function ProductManager({ store, onBack }) {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const visibleProducts = products.filter(product => product.name.toLowerCase().includes(search.trim().toLowerCase()));
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const imagePath = form.imageUrl.trim();
  const validImagePath = /^(\/products\/|https:\/\/).+/.test(imagePath);

  useEffect(() => {
    const productsRef = collection(db, "stores", store.id, "products");

    return onSnapshot(
      productsRef,
      (snapshot) => {
        const items = snapshot.docs.map((item) => ({
          ...item.data(),
          id: item.id,
        }));

        setProducts(items);
        setLoading(false);
        setLoadError("");
      },
      (err) => {
        setLoadError(`Could not load products (${err.code}).`);
        setLoading(false);
      }
    );
  }, [store.id]);

  function changeField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
  }

  function startEdit(product) {
    setEditingId(product.id);
    setForm({
      name: product.name,
      price: (product.priceInPence / 100).toFixed(2),
      imageUrl: product.imageUrl || "",
    });
    setError("");
    setNotice("");
  }

  async function saveProduct(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    const name = form.name.trim();
    const price = form.price.trim();

    if (!name) {
      setError("Enter a product name.");
      return;
    }

    if (!/^\d+(\.\d{1,2})?$/.test(price)) {
      setError("Enter a price such as 12.99.");
      return;
    }

    if (imagePath && !validImagePath) {
      setError("Use a path like /products/bag.jpg or an HTTPS image URL.");
      return;
    }

    const [pounds, pence = ""] = price.split(".");
    const priceInPence = Number(pounds) * 100 + Number(pence.padEnd(2, "0"));

    if (!Number.isSafeInteger(priceInPence)) {
      setError("The price is too large.");
      return;
    }

    const data = { name, priceInPence, imageUrl: imagePath };
    const productsRef = collection(db, "stores", store.id, "products");

    setBusy(true);
    try {
      if (editingId) {
        await updateDoc(doc(productsRef, editingId), data);
        setNotice(`Updated ${name}.`);
      } else {
        await addDoc(productsRef, data);
        setNotice(`Added ${name}.`);
      }
      resetForm();
    } catch (err) {
      setError(`Could not save the product (${err.code}).`);
    } finally {
      setBusy(false);
    }
  }

  async function removeProduct(product) {
    if (!window.confirm(`Delete "${product.name}" from ${store.name}?`)) {
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");

    try {
      await deleteDoc(doc(db, "stores", store.id, "products", product.id));
      if (editingId === product.id) resetForm();
      setNotice(`Deleted ${product.name}.`);
    } catch (err) {
      setError(`Could not delete the product (${err.code}).`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="store-panel">
      <button type="button" onClick={onBack} disabled={busy}>
        ← Your stores
      </button>

      <h2 style={{ marginTop: "20px" }}>Products for {store.name}</h2>

      {products.length > 0 && <label className="inventory-search">Find a product in {store.name}
        <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by product name" />
        <small>{visibleProducts.length} of {products.length} products</small>
      </label>}

      {loadError ? (
        <p className="form-error" role="alert">{loadError}</p>
      ) : loading ? (
        <p className="muted">Loading products…</p>
      ) : products.length === 0 ? (
        <p className="muted">Add your first product below.</p>
      ) : (
        <ul className="store-list">
          {visibleProducts.map((product) => (
            <li key={product.id} style={{ flexWrap: "wrap" }}>
              {product.imageUrl && (
                <img
                  src={product.imageUrl}
                  alt=""
                  width={64}
                  height={64}
                  loading="lazy"
                  style={{ objectFit: "cover", borderRadius: "8px" }}
                />
              )}

              <strong>{product.name}</strong>
              <span>{currency.format(product.priceInPence / 100)}</span>

              <button type="button" disabled={busy} onClick={() => startEdit(product)}>
                Edit
              </button>
              <button type="button" disabled={busy} onClick={() => removeProduct(product)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      <form className="draft-form" onSubmit={saveProduct}>
        <h3>{editingId ? "Edit product" : "Add a product"}</h3>

        <label htmlFor="product-name">Product name</label>
        <input
          id="product-name"
          name="name"
          value={form.name}
          onChange={changeField}
          placeholder="Cotton tote bag"
          maxLength={100}
          disabled={busy}
          required
        />

        <label htmlFor="product-price">Price (£)</label>
        <input
          id="product-price"
          name="price"
          type="text"
          inputMode="decimal"
          value={form.price}
          onChange={changeField}
          placeholder="12.99"
          disabled={busy}
          required
        />

        <label htmlFor="product-image">Product image (optional)</label>
        <input
          id="product-image"
          name="imageUrl"
          type="text"
          value={form.imageUrl}
          onChange={changeField}
          placeholder="/products/bag.jpg or https://..."
          maxLength={2048}
          disabled={busy}
          aria-describedby="image-help"
        />
        <small id="image-help">
          Paste a direct image link or enter the path to a photo in your project.
        </small>

        {validImagePath && (
          <img
            src={imagePath}
            alt="Product preview"
            width={120}
            height={120}
            style={{ objectFit: "cover", borderRadius: "8px" }}
          />
        )}

        <button className="primary-button" type="submit" disabled={busy}>
          {busy ? "Please wait…" : editingId ? "Save changes" : "Add product"}
        </button>

        {editingId && (
          <button type="button" onClick={resetForm} disabled={busy}>
            Cancel edit
          </button>
        )}

        {error && <p className="form-error" role="alert">{error}</p>}
        <p role="status">{notice}</p>
      </form>
    </section>
  );
}