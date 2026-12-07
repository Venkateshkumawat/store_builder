import { useState } from "react";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "./firebase";

export default function ShopAccount() {
  const [signup,setSignup] = useState(false);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  async function login(event, google) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      if (google) await signInWithPopup(auth,new GoogleAuthProvider());
      else {
        const data = new FormData(event.currentTarget);
        const action = signup ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
        await action(auth,data.get("email").trim(),data.get("password"));
      }
    } catch(err) { setError("Could not sign in (" + err.code + ")."); }
    finally { setBusy(false); }
  }
  return <form className="atelier-form" onSubmit={e=>login(e,false)}>
    <h2>{signup ? "Create an account" : "Customer sign in"}</h2>
    <label>Email<input name="email" type="email" autoComplete="email" required/></label>
    <label>Password<input name="password" type="password" autoComplete={signup?"new-password":"current-password"} required/></label>
    <button className="dark" disabled={busy}>{signup?"Create account":"Sign in"}</button>
    <button type="button" disabled={busy} onClick={e=>login(e,true)}>Continue with Google</button>
    <button type="button" disabled={busy} onClick={()=>{setSignup(!signup);setError("");}}>{signup?"Already registered? Sign in":"New customer? Create account"}</button>
    {error && <p role="alert">{error}</p>}
  </form>;
}
