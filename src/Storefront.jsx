import { useEffect, useState } from "react";

const gbp = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
});

export default function Storefront({ storeId }) {
  const [store, setStore] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadStore() {
      try {
        const response = await fetch(
          `/api/storefront?id=${encodeURIComponent(storeId)}`,
          { signal: controller.signal }
        );

        if (response.status === 404) {
          throw new Error("This storefront is unavailable.");
        }

        if (!response.ok) {
          throw new Error("Could not load this shop. Please refresh to try again.");
        }

        const data = await response.json();
        setStore(data);
        document.title = `${data.name} | Store Builder`;
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message);
        }
      }
    }

    loadStore();
    return () => controller.abort();
  }, [storeId]);

  if (error) {
    return <main className="shop-page"><p role="alert">{error}</p></main>;
  }

  if (!store) {
    return <main className="shop-page"><p role="status">Loading shop…</p></main>;
  }

  return (
    <main className="shop-page" style={{ "--shop-colour": store.colour }}>
      <header className="shop-header">
        <h1>{store.name}</h1>
      </header>

      <section aria-labelledby="collection-heading">
        <h2 id="collection-heading">Shop the collection</h2>

        {store.products.length === 0 ? (
          <p>There are currently no products available.</p>
        ) : (
          <div className="shop-grid">
            {store.products.map((product) => (
              <article className="shop-product" key={product.id}>
                {product.imageUrl && (
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    loading="lazy"
                  />
                )}
                <div className="shop-product-details">
                  <h3>{product.name}</h3>
                  <p>{gbp.format(product.priceInPence / 100)}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}