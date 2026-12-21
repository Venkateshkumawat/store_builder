import { useRef, useState } from "react";
import "./store-content.css";

export const networks = {
  Instagram: "instagram", Facebook: "facebook", X: "x", YouTube: "youtube",
  TikTok: "tiktok", LinkedIn: "linkedin", Pinterest: "pinterest", WhatsApp: "whatsapp"
};

export function StoreStory({ content }) {
  if (!content) return null;
  const { about, photos, trusted } = content;
  return <>
    {(about || photos.length > 0) && <section className="shop-story">
      {about && <div><h2>About us</h2><p>{about}</p></div>}
      {photos.map((photo, i) => <img key={i} src={photo.url} alt={photo.alt} loading="lazy"
        referrerPolicy="no-referrer" onError={e => e.currentTarget.hidden = true} />)}
    </section>}
    {trusted && <section className="shop-trust">
      <h2>Trusted by</h2>
      {trusted.split("\n").filter(line => line.trim()).map((line,i) => <strong key={i}>{line}</strong>)}
    </section>}
  </>;
}

export function StoreFooter({ name, content, onTrack, onNavigate, onEdit, busy }) {
  const dialog = useRef(null);
  const [page, setPage] = useState(null);
  return <footer className="shop-footer">
    <div className="footer-columns">
      <div>
        <strong>{name}</strong>
        {content?.info && <><h3>Store info</h3><p>{content.info}</p></>}
        {onEdit && <button type="button" disabled={busy} onClick={onEdit}>Edit footer</button>}
      </div>
      <div hidden={!onNavigate && !onTrack}>
        <h3>Shop</h3>
        {onNavigate && <>
          <button type="button" disabled={busy} onClick={() => onNavigate("collection")}>Browse collection</button>
          <button type="button" disabled={busy} onClick={() => onNavigate("bag")}>View cart</button>
        </>}
        {onTrack && <button type="button" disabled={busy} onClick={onTrack}>Track an order</button>}
      </div>
      {content?.groups.map((group, i) => group.pages.length > 0 && <div key={i}>
        <h3>{group.name}</h3>
        {group.pages.map((item, j) => <button key={j} type="button" onClick={() => {
          setPage(item);
          dialog.current.showModal();
        }}>{item.title || "Untitled page"}</button>)}
      </div>)}
    </div>
    {content?.socials.length > 0 && <div className="footer-socials">
      {content.socials.map(({ network, url }, i) => /^https:\/\//i.test(url) && <a key={i} href={url} target="_blank" rel="noopener noreferrer">
        {network === "LinkedIn" ? <b aria-hidden="true">in</b> : <img width="20" height="20" alt="" loading="lazy" referrerPolicy="no-referrer"
          src={"https://cdn.simpleicons.org/" + networks[network] + "/ffffff"}
          onError={e => e.currentTarget.hidden = true} />}
        {network}
      </a>)}
    </div>}
    <dialog ref={dialog} aria-label={page?.title || "Store page"} onClose={() => setPage(null)}>
      <button type="button" onClick={() => dialog.current.close()}>Close ×</button>
      <h2>{page?.title}</h2>
      <p>{page?.body}</p>
    </dialog>
  </footer>;
}
