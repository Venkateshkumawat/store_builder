import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import Storefront from "./Storefront.jsx";
import "./index.css";
import "./App.css";

const storeRoute = window.location.pathname.match(
  /^\/store\/([A-Za-z0-9]{20})\/?$/
);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    {storeRoute ? <Storefront storeId={storeRoute[1]} /> : <App />}
  </StrictMode>
);