import { useEffect, useState } from "react";
import { auth } from "./firebase";
import { networks, StoreFooter } from "./StoreContent";

const empty = { info: "", about: "", trusted: "", photos: [], groups: [], socials: [] };

async function request(id, changes) {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error("Please sign in again.");
  const response = await fetch("/api/store-content?id=" + encodeURIComponent(id), {
    method: changes ? "PUT" : "GET",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: changes && JSON.stringify(changes)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Please retry.");
  return data;
}

export default function StoreContentEditor({ store, onBack, backLabel = "← Your stores", onSaved }) {
  const [content, setContent] = useState(null);
  const [revision, setRevision] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let active = true;
    request(store.id).then(data => {
      if (active) {
        setContent(data.content || empty);
        setRevision(data.revision);
      }
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [store.id]);

  function edit(apply) {
    const next = structuredClone(content);
    apply(next);
    setContent(next);
    setDirty(true);
    setNotice("");
    setError("");
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await request(store.id, { content, revision });
      setRevision(data.revision);
      setContent(data.content);
      onSaved?.(data.content);
      setDirty(false);
      setNotice("Saved for " + store.name + ".");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="store-panel story-editor">
    <button type="button" disabled={busy} onClick={() => {
      if (!dirty || window.confirm("Discard unsaved changes?")) onBack();
    }}>{backLabel}</button>
    <h2>Store info &amp; footer · {store.name}</h2>
    {!content && !error && <p>Loading store content…</p>}
    {content && <form onSubmit={save}>
      <fieldset disabled={busy}>
        <label>Store info<textarea rows={3} maxLength={1000} placeholder="Opening hours, collection address and contact details"
          value={content.info} onChange={e => edit(c => c.info = e.target.value)} /></label>
        <label>About us<textarea rows={5} maxLength={4000} placeholder="Tell the story of your shop"
          value={content.about} onChange={e => edit(c => c.about = e.target.value)} /></label>
        <label>Trusted by<textarea rows={2} maxLength={500} placeholder="One customer or partner name per line, with permission"
          value={content.trusted} onChange={e => edit(c => c.trusted = e.target.value)} /></label>
        <h3>Shop photos</h3>
        {content.photos.map((photo, i) => <div className="story-row" key={i}>
          <label>Photo URL<input required type="url" pattern="https://.+" maxLength={2048} placeholder="https://…"
            value={photo.url} onChange={e => edit(c => c.photos[i].url = e.target.value)} /></label>
          <label>Image description<input required maxLength={150} value={photo.alt}
            onChange={e => edit(c => c.photos[i].alt = e.target.value)} /></label>
          <button type="button" onClick={() => edit(c => c.photos.splice(i, 1))}>Remove photo</button>
        </div>)}
        {content.photos.length < 3 && <button type="button" onClick={() => edit(c => c.photos.push({url:"", alt:""}))}>+ Add photo</button>}
        <h3>Footer groups</h3>
        {content.groups.map((group, i) => <div className="story-group" key={i}>
          <label>Group name<input required maxLength={60} placeholder="Company" value={group.name}
            onChange={e => edit(c => c.groups[i].name = e.target.value)} /></label>
          {group.pages.map((page, j) => <div className="story-page" key={j}>
            <label>Page title<input required maxLength={80} placeholder="Our journey" value={page.title}
              onChange={e => edit(c => c.groups[i].pages[j].title = e.target.value)} /></label>
            <label>Page text<textarea required rows={5} maxLength={5000} value={page.body}
              onChange={e => edit(c => c.groups[i].pages[j].body = e.target.value)} /></label>
            <button type="button" onClick={() => edit(c => c.groups[i].pages.splice(j, 1))}>Remove page</button>
          </div>)}
          {group.pages.length < 15 && <button type="button" onClick={() => edit(c => c.groups[i].pages.push({title:"",body:""}))}>+ Create page</button>}
          <button type="button" onClick={() => {
            if (!group.pages.length || window.confirm("Remove this group and all its pages?")) edit(c => c.groups.splice(i, 1));
          }}>Remove group</button>
        </div>)}
        {content.groups.length < 8 && <button type="button" onClick={() => edit(c => c.groups.push({name:"",pages:[]}))}>+ Add group</button>}
        <h3>Social links</h3>
        {content.socials.map((social, i) => <div key={i} className="story-row">
          <label>Network<select value={social.network} onChange={e => edit(c => c.socials[i].network = e.target.value)}>
            {Object.keys(networks).map(name => <option key={name}>{name}</option>)}
          </select></label>
          <label>Profile URL<input type="url" required pattern="https://.+" maxLength={2048} placeholder="https://…"
            value={social.url} onChange={e => edit(c => c.socials[i].url = e.target.value)} /></label>
          <button type="button" onClick={() => edit(c => c.socials.splice(i, 1))}>Remove link</button>
        </div>)}
        {content.socials.length < 12 && <button type="button" onClick={() => edit(c => c.socials.push({network:"Instagram",url:""}))}>+ Add social link</button>}
      </fieldset>
      <h3>Footer preview</h3>
      <StoreFooter name={store.name} content={content} />
      <p>{store.status === "published" ? "Saving updates your live shop." : "Customers will see these changes when you publish."}</p>
      <button className="primary-button" disabled={busy || !dirty}>{busy ? "Saving…" : "Save changes"}</button>
    </form>}
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert" className="form-error">{error}</p>}
  </section>;
}
