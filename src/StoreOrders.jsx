import { useEffect, useState } from "react";
import { money, orderRequest } from "./orderClient";

export default function StoreOrders({store, onBack}) {
  const [orders,setOrders] = useState(null);
  const [filter,setFilter] = useState("");
  const [customer,setCustomer] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    orderRequest(store.id,"GET",undefined,true).then(data => active && setOrders(data.orders))
      .catch(err => active && setError(err.message));
    return () => { active = false; };
  },[store.id]);
  async function update(orderId,status) {
    setBusy(true); setError("");
    try {
      await orderRequest(store.id,"PATCH",{orderId,status});
      setOrders(old => old.map(o => o.id === orderId ? {...o,status} : o));
    } catch(err) { setError(err.message); } finally { setBusy(false); }
  }
  const customers = new Map((orders || []).map(o => [o.uid,o.email]));
  const visible = (orders || []).filter(o => (!customer || customer === o.uid) &&
    (o.name + " " + o.email + " " + o.id).toLowerCase().includes(filter.toLowerCase()));
  return <section className="store-panel">
    <button onClick={onBack}>← Your stores</button>
    <h2>Orders &amp; customers · {store.name}</h2>
    <div className="draft-form">
      <label htmlFor="choose-customer">Customer history</label>
      <select id="choose-customer" value={customer} onChange={e=>setCustomer(e.target.value)}>
        <option value="">All customers ({customers.size})</option>
        {[...customers].map(([uid,email])=><option key={uid} value={uid}>{email}</option>)}
      </select>
      <label htmlFor="order-search">Search name, email or order reference</label>
      <input id="order-search" value={filter} onChange={e=>setFilter(e.target.value)}/>
    </div>
    {error && <p role="alert">{error}</p>}
    {!orders && !error && <p>Loading orders…</p>}
    {orders && !visible.length && <p>No matching orders.</p>}
    {visible.map(o=><article key={o.id} style={{borderTop:"1px solid #d5d3c9",padding:"20px 0"}}>
      <h3>{o.name} · {money(o.total)}</h3>
      <p>{o.email} · {new Date(o.createdAt).toLocaleDateString()} · #{o.id.slice(0,8)}</p>
      <p>{o.lines.map(l=>l.quantity+" × "+l.name).join(", ")}</p>
      <p>{o.payment} · {o.status}</p>
      {o.status==="Received" && <button disabled={busy} onClick={()=>update(o.id,"Ready")}>Mark ready for collection</button>}
      {o.status==="Ready" && <button disabled={busy} onClick={()=>update(o.id,"Collected")}>Mark collected</button>}
      {["Ready","Received"].includes(o.status) && <button disabled={busy} onClick={()=>window.confirm("Cancel this order?") && update(o.id,"Cancelled")}>Cancel order</button>}
    </article>)}
  </section>;
}
