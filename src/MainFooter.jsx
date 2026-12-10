import { useRef } from "react";
import "./MainFooter.css";

const guides = {
  "About Store Builder": "Store Builder helps independent retailers publish a catalogue and take collection orders. Each shop has its own public link, products, customer history and contact information.",
  "Publishing a shop": "In Your stores, enter a name, choose a colour and save your draft. Use Manage products to add a product and its price. Select Publish store, then Open shop to review the customer view and copy its address.",
  "Products and prices": "Choose Manage products on a store. Enter prices in pounds, such as 12.99. Add a direct HTTPS image link if you have one. Use Edit to update an item or Delete to remove it from the catalogue.",
  "Store pages": "Select Store info & footer. Add your opening hours and collection address, then create a group and add a page such as Our journey. Preview the footer before saving. Changes to published stores appear when shoppers next load the page.",
  "Collection orders": "Open Orders & customers for the relevant shop. Mark an order ready once it is packed. When the customer arrives, collect payment and mark the order collected. Customers can see updates in My account.",
  "Customer records": "Open Orders & customers and search by name or email. Select View orders to review that customer’s history for this shop. Customers appear after their first order."
};

function Guide({ title }) {
  const dialog = useRef(null);
  return <>
    <button type="button" onClick={() => dialog.current.showModal()}>{title}</button>
    <dialog ref={dialog} aria-label={title}>
      <h2>{title}</h2>
      <p>{guides[title]}</p>
      <button type="button" onClick={() => dialog.current.close()}>Close</button>
    </dialog>
  </>;
}

export default function MainFooter({ signedIn, onAccess }) {
  return <footer className="main-footer">
    <div className="footer-inner">
      <div className="footer-grid">
        <div className="footer-brand">
          <a className="brand" href="#builder-top">
            <span className="brand-mark" aria-hidden="true">S</span>Store Builder
          </a>
          <p>Your shop, from the first product to the next collection.</p>
        </div>
        <nav aria-label="Store Builder">
          <h2>Platform</h2>
          <Guide title="About Store Builder" />
          {signedIn ? <a href="#workspace">Your workspace</a> : <>
            <a href="#how-it-works">How it works</a>
            <a href="#merchant-access" onClick={() => onAccess(false)}>Merchant sign in</a>
            <a href="#merchant-access" onClick={() => onAccess(true)}>Create account</a>
          </>}
          <a href="/store/V59oniTMV1ik3NFirDQU" target="_blank" rel="noopener noreferrer">Example shop ↗</a>
        </nav>
        <nav aria-label="Merchant guides">
          <h2>Merchant guides</h2>
          <Guide title="Publishing a shop" />
          <Guide title="Products and prices" />
          <Guide title="Store pages" />
        </nav>
        <nav aria-label="Order help">
          <h2>Orders &amp; customers</h2>
          <Guide title="Collection orders" />
          <Guide title="Customer records" />
        </nav>
      </div>
      <div className="footer-base">
        <small>© {new Date().getFullYear()} Store Builder</small>
        <a href="#builder-top">Back to top ↑</a>
      </div>
    </div>
  </footer>;
}
