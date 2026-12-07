import { useEffect, useState } from "react";
import { money } from "./orderClient";

const exampleStoreId = "V59oniTMV1ik3NFirDQU";

export default function MerchantIntro({ onRegister }) {
  const [example, setExample] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/storefront?id=" + exampleStoreId, { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => { if (data?.products?.length) setExample(data); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return (
    <section className="merchant-intro">
      <h1>Build your<br /><em>storefront.</em></h1>
      <p>Give customers a shop of their own to browse. Manage your catalogue, colours and collection orders from one workspace.</p>
      <button className="intro-cta" onClick={onRegister}>Create your store <span aria-hidden="true">→</span></button>
      {example && <a className="example-shop" href={"/store/" + exampleStoreId}>
        {example.products[0].imageUrl && <img src={example.products[0].imageUrl} alt="" />}
        <span><small>Explore a published shop</small><strong>{example.name}</strong>
          <span>{example.products[0].name} · {money(example.products[0].priceInPence)}</span></span>
        <span aria-hidden="true">↗</span>
      </a>}
    </section>
  );
}
