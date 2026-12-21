import StoreContentEditor from "./StoreContentEditor";
import { StoreStory, StoreFooter } from "./StoreContent";
import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./firebase";
import { money, orderRequest } from "./orderClient";
import ShopAccount from "./ShopAccount";
import Catalogue, { ProductPhoto } from "./Catalogue";
import "./boutique.css";

function freshBag() {
  return { key: crypto.randomUUID(), quantities: {} };
}

export default function Storefront({ storeId }) {
  const [store,setStore] = useState(null);
  const [loadError,setLoadError] = useState("");
  const [page,setPage] = useState("shop");
  const [user,setUser] = useState(null);
  const [editorAccess, setEditorAccess] = useState(null);
  const canEdit = Boolean(user && editorAccess?.uid === user.uid && editorAccess.storeId === storeId);
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    async function checkAccess() {
      const token = await user.getIdToken();
      const response = await fetch("/api/store-content?view=access&id=" + encodeURIComponent(storeId), {
        headers: { Authorization: "Bearer " + token },
        signal: controller.signal
      });
      if (!response.ok) return;
      const access = await response.json();
      if (!controller.signal.aborted && access.canEdit) setEditorAccess({ uid: user.uid, storeId });
    }
    checkAccess().catch(() => {});
    return () => controller.abort();
  }, [storeId, user]);
  const [orders,setOrders] = useState(null);
  const [receipt,setReceipt] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [name,setName] = useState("");
  const storageKey = "store-bag:" + storeId;
  const [bag,setBag] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey));
      if (saved?.key && saved.quantities) return saved;
    } catch { /* A private browser can disable storage. */ }
    return freshBag();
  });

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/storefront?id="+encodeURIComponent(storeId),{signal:controller.signal})
      .then(async r => { if (!r.ok) throw new Error(r.status===404?"Storefront unavailable.":"Could not load the shop."); return r.json(); })
      .then(data=>{setStore(data);document.title=data.name;})
      .catch(err=>{if(!controller.signal.aborted)setLoadError(err.message);});
    return ()=>controller.abort();
  },[storeId]);
  useEffect(()=>onAuthStateChanged(auth,next=>{setEditorAccess(null);setUser(next);setPage(current => current === "editor" ? "shop" : current);setOrders(null);setReceipt(null);setName(next?.displayName || "");}),[]);
  useEffect(()=>{
    try { sessionStorage.setItem(storageKey,JSON.stringify(bag)); } catch { /* Keep bag in memory. */ }
  },[storageKey,bag]);
  useEffect(()=>{
    if (page!=="account" || !user) return;
    let active=true;
    orderRequest(storeId).then(data=>active && setOrders(data.orders)).catch(err=>active && setError(err.message));
    return ()=>{active=false;};
  },[storeId,page,user]);

  function navigate(next) {
    setError(""); setReceipt(null); setPage(next); window.scrollTo(0,0);
  }
  function change(id,delta) {
    setBag(old=>({...old,key:crypto.randomUUID(),quantities:{...old.quantities,
      [id]:Math.min(20,Math.max(0,(old.quantities[id] || 0)+delta))}}));
  }
  if (!store) return <main className="atelier"><p role="status">{loadError || "Opening the shop…"}</p></main>;
  const lines = store.products.filter(p=>bag.quantities[p.id]>0);
  const count = lines.reduce((n,p)=>n+bag.quantities[p.id],0);
  const total = lines.reduce((n,p)=>n+p.priceInPence*bag.quantities[p.id],0);
  async function placeOrder(e) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const result = await orderRequest(storeId,"POST",{requestId:bag.key,name,
        items:lines.map(p=>({id:p.id,quantity:bag.quantities[p.id],unitPrice:p.priceInPence}))});
      setReceipt(result);setBag(freshBag());setPage("receipt");window.scrollTo(0,0);
    } catch(err) {setError(err.message);} finally {setBusy(false);}
  }
  function add(product) {change(product.id,1); navigate("bag");}
  const featured = store.products.find(product => product.imageUrl) || store.products[0];
  if (page === "editor" && canEdit) {
    return <main className="storefront-editor">
      <StoreContentEditor store={{ id: storeId, name: store.name, status: "published" }}
        backLabel="← Back to shop" onBack={() => navigate("shop")}
        onSaved={content => setStore(current => ({ ...current, content }))} />
    </main>;
  }
  return <main className="atelier" style={{"--tint":store.colour}}>
    <header className="atelier-nav">
      <button className="wordmark" disabled={busy} onClick={()=>navigate("shop")}>{store.name}</button>
      <nav aria-label="Shop navigation">
        <button disabled={busy} aria-current={page==="shop" ? "page" : undefined} onClick={()=>navigate("shop")}>Home</button>
        <button disabled={busy} aria-current={page==="collection" ? "page" : undefined} onClick={()=>navigate("collection")}>Collection</button>
        <button disabled={busy} aria-current={page==="account" ? "page" : undefined} onClick={()=>navigate("account")}>My account</button>
        <button className="bag-link" aria-current={page==="bag" ? "page" : undefined} disabled={busy} onClick={()=>navigate("bag")}>Cart ({count})</button>
      </nav>
    </header>
    {page === "shop" && (featured ? (
      <section className="editorial-hero" aria-labelledby="featured-title">
        <div className="editorial-copy">
          <p className="featured-label">Featured at {store.name}</p>
          <h1 id="featured-title">{featured.name}</h1>
          <p className="hero-price">{money(featured.priceInPence)}</p>
          <div className="editorial-actions">
            <button className="dark" onClick={() => add(featured)}>Add to cart <span aria-hidden="true">→</span></button>
            <button className="text-action" onClick={() => navigate("collection")}>Explore collection</button>
          </div>
          <details className="collection-info">
            <summary>Payment &amp; collection</summary>
            <p>Place your order online and pay when you collect it. Follow its status in My account.</p>
          </details>
        </div>
        <ProductPhoto product={featured} prominent />
      </section>
    ) : <section className="atelier-section"><h1>{store.name}</h1><p>Our collection is coming soon. Check back for new products.</p></section>)}
    {(page === "collection" || (page === "shop" && featured)) && (
      <Catalogue key={page} products={store.products} onAdd={add} embedded={page === "shop"} />
    )}
    {page==="bag" && <section className="atelier-section"><button className="back-to-collection" disabled={busy} onClick={()=>navigate("collection")}>← Continue shopping</button><h1>Your shopping cart</h1>
      {!count ? <><p>Your cart is empty.</p><button onClick={()=>navigate("shop")}>Browse collection</button></> :
        <div className="atelier-checkout"><div>{lines.map(p=><article className="bag-row" key={p.id}>
          {p.imageUrl && <img src={p.imageUrl} alt=""/>}<div><h3>{p.name}</h3><p>{money(p.priceInPence)} each</p>
          <div className="quantity"><button disabled={busy} aria-label={"Remove one "+p.name} onClick={()=>change(p.id,-1)}>−</button>
          <span>{bag.quantities[p.id]}</span><button disabled={busy || bag.quantities[p.id]>=20} aria-label={"Add one "+p.name} onClick={()=>change(p.id,1)}>+</button></div></div>
        </article>)}</div><aside><h2>Order summary</h2><p className="total">Total <strong>{money(total)}</strong></p>
        {user ? <form className="atelier-form" onSubmit={placeOrder}>
          <label>Collection name<input value={name} required maxLength={80} autoComplete="name" onChange={e=>setName(e.target.value)}/></label>
          <p>{user.email}</p><p>Payment is due on collection. View collection status in My account.</p>
          <button className="dark" disabled={busy || !name.trim()}>{busy?"Placing order…":"Place collection order"}</button></form> : <ShopAccount/>}
        </aside></div>}
    </section>}
    {page==="receipt" && receipt && <section className="atelier-section"><h1>Order received.</h1>
      <p>Reference #{receipt.id.slice(0,8)} · {money(receipt.total)} due on collection.</p>
      <button className="dark" onClick={()=>navigate("account")}>View my orders</button></section>}
    {page==="account" && <section className="atelier-section">{user ? <>
      <h1>My account</h1><p>{user.email}</p><button onClick={()=>signOut(auth).catch(e=>setError(e.message))}>Sign out</button>
      <h2>My orders</h2>{!orders && !error && <p>Loading orders…</p>}{orders?.length===0 && <p>Your orders from this shop will appear here.</p>}
      {orders?.map(o=><article className="history" key={o.id}><h3>Order #{o.id.slice(0,8)}</h3>
        <p>{o.lines.map(l=>l.quantity+" × "+l.name).join(", ")}</p><p>{money(o.total)} · {o.status} · {o.payment}</p></article>)}
    </> : <ShopAccount/>}</section>}
    {error && <p role="alert" className="shop-error">{error}</p>}
    {page === "shop" && <StoreStory content={store.content} />}
    <StoreFooter name={store.name} content={store.content} busy={busy} onNavigate={navigate} onEdit={canEdit ? () => navigate("editor") : undefined} onTrack={() => navigate("account")} />
  </main>;
}
