import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./firebase";
import { money, orderRequest } from "./orderClient";
import ShopAccount from "./ShopAccount";
import "./boutique.css";

function freshBag() {
  return { key: crypto.randomUUID(), quantities: {} };
}

export default function Storefront({ storeId }) {
  const [store,setStore] = useState(null);
  const [loadError,setLoadError] = useState("");
  const [page,setPage] = useState("shop");
  const [user,setUser] = useState(null);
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
  useEffect(()=>onAuthStateChanged(auth,next=>{setUser(next);setOrders(null);setReceipt(null);setName(next?.displayName || "");}),[]);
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
  const featured = store.products[0];
  return <main className="atelier" style={{"--tint":store.colour}}>
    <header className="atelier-nav">
      <button className="wordmark" disabled={busy} onClick={()=>navigate("shop")}>{store.name}</button>
      <nav aria-label="Shop navigation">
        <button disabled={busy} onClick={()=>navigate("shop")}>Collection</button>
        <button disabled={busy} onClick={()=>navigate("account")}>My account</button>
        <button className="bag-link" disabled={busy} onClick={()=>navigate("bag")}>Bag ({count})</button>
      </nav>
    </header>
    {page==="shop" && (featured ? <>
      <section className="atelier-feature">
        <div className="atelier-photo">{featured.imageUrl && <img src={featured.imageUrl} alt={featured.name}/>}</div>
        <div className="atelier-detail">
          <p className="eyebrow">The collection</p>
          <h1>{featured.name}</h1><p className="atelier-price">{money(featured.priceInPence)}</p>
          <button className="dark" onClick={()=>add(featured)}>Add to bag</button>
          <p className="service">Store collection · Pay on collection</p>
        </div>
      </section>
      {store.products.length>1 && <section><h2>More from {store.name}</h2><div className="atelier-grid">
        {store.products.slice(1).map(p=><article key={p.id}>{p.imageUrl && <img src={p.imageUrl} alt={p.name}/>}
          <h3>{p.name}</h3><p>{money(p.priceInPence)}</p><button onClick={()=>add(p)}>Add to bag</button></article>)}
      </div></section>}
    </> : <h1>The collection is currently empty.</h1>)}
    {page==="bag" && <section className="atelier-section"><h1>Your shopping bag</h1>
      {!count ? <><p>Your bag is empty.</p><button onClick={()=>navigate("shop")}>Browse collection</button></> :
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
    <footer>{store.name}</footer>
  </main>;
}
