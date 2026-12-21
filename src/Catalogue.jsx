import { useState } from "react";
import { money } from "./orderClient";

export function ProductPhoto({ product, prominent = false }) {
  const [failedUrl, setFailedUrl] = useState(null);
  return (
    <figure className={prominent ? "product-stage feature-stage" : "product-stage"}>
      {product.imageUrl && failedUrl !== product.imageUrl ? (
        <img src={product.imageUrl} alt={product.name} loading={prominent ? "eager" : "lazy"}
          onError={() => setFailedUrl(product.imageUrl)} />
      ) : <span>Image unavailable</span>}
    </figure>
  );
}

export default function Catalogue({ products, onAdd, embedded = false }) {
  const Heading = embedded ? "h2" : "h1";
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("featured");
  const visible = products.filter(product =>
    product.name.toLowerCase().includes(search.trim().toLowerCase()));
  if (sort === "low") visible.sort((a, b) => a.priceInPence - b.priceInPence);
  if (sort === "high") visible.sort((a, b) => b.priceInPence - a.priceInPence);

  return (
    <section className="catalogue">
      <div className="collection-heading"><Heading>The collection</Heading>
        <span role="status">{visible.length} {visible.length === 1 ? "product" : "products"}</span></div>
      <div className="catalogue-tools">
        <label>Find a product<input type="search" placeholder="Search by name" value={search}
          onChange={event => setSearch(event.target.value)} /></label>
        <label>Sort by<select value={sort} onChange={event => setSort(event.target.value)}>
          <option value="featured">Featured</option>
          <option value="low">Price: low to high</option>
          <option value="high">Price: high to low</option>
        </select></label>
      </div>
      {visible.length ? <div className="catalogue-grid">
        {visible.map(product => <article key={product.id}>
          <ProductPhoto product={product} />
          <div className="product-details"><h3>{product.name}</h3><p>{money(product.priceInPence)}</p></div>
          <button onClick={() => onAdd(product)}>Add to cart</button>
        </article>)}
      </div> : <p role="status">{products.length ? "No products match your search." : "No products are available yet."}</p>}
    </section>
  );
}
