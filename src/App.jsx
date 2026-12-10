import MainFooter from "./MainFooter";
import "./store-content.css";
import { useEffect, useState } from "react";
import StorePanel from "./StorePanel";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { auth } from "./firebase";
import "./App.css";
import MerchantIntro from "./MerchantIntro";
export default function App() {
  const [user, setUser] = useState(null);
  const [isSignup, setIsSignup] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setCheckingSession(false);
    });
  }, []);

  async function handleLogin(event) {
  event.preventDefault();
  setError("");
  setBusy(true);

  try {
    if (isSignup) {
      await createUserWithEmailAndPassword(auth, email.trim(), password);
    } else {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    }

    setPassword("");
    setIsSignup(false);
  } catch (err) {
    const messages = {
      "auth/email-already-in-use": "This email already has an account. Choose Sign in.",
      "auth/weak-password": "Choose a stronger password and try again.",
      "auth/password-does-not-meet-requirements": "Your password does not meet the project's password requirements.",
      "auth/invalid-credential": "Check your email and password, then try again.",
      "auth/network-request-failed": "Check your internet connection and try again.",
    };
    setError(messages[err.code] || `Could not continue (${err.code}).`);
  } finally {
    setBusy(false);
  }
}

async function handleGoogleLogin() {
  setError("");
  setBusy(true);

  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
    setPassword("");
    setIsSignup(false);
  } catch (err) {
    if (err.code === "auth/popup-blocked") {
      setError("Allow pop-ups for this site, then click Continue with Google again.");
    } else if (err.code !== "auth/popup-closed-by-user") {
      setError(`Google sign-in failed (${err.code}).`);
    }
  } finally {
    setBusy(false);
  }
}

  async function handleLogout() {
    setError("");
    setBusy(true);

    try {
      await signOut(auth);
    } catch {
      setError("Could not sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  }

    if (checkingSession) {
    return <main className="session-loading">Opening your workspace…</main>;
  }

  return (
    <div className="builder">
      <header className="topbar" id="builder-top">
        <div className="topbar-inner">
          <span className="brand">
            <span className="brand-mark" aria-hidden="true">S</span>
            Store Builder
          </span>

          {!user && <a className="topbar-link" href="#merchant-access" onClick={() => { setIsSignup(false); setError(""); setPassword(""); }}>Merchant sign in</a>}
          {user && (
            <button
              className="signout"
              type="button"
              onClick={handleLogout}
              disabled={busy}
            >
              {busy ? "Signing out…" : "Sign out"}
            </button>
          )}
        </div>
      </header>

      {user ? (
        <main className="workspace" id="workspace">
          <h1>Your workspace</h1>
          <p className="muted">Signed in as {user.email}</p>

        <StorePanel key={user.uid} user={user} />

          {error && <p className="form-error" role="alert">{error}</p>}
        </main>
      ) : (
        <>
        <main className="login-layout">
          <MerchantIntro onRegister={() => {
            setIsSignup(true);
            setError("");
            setPassword("");
            document.getElementById("email")?.focus();
          }} />

         <section id="merchant-access" className="login-card" aria-labelledby="login-heading">
  <h2 id="login-heading">
    {isSignup ? "Create a merchant account" : "Merchant sign in"}
  </h2>

  <form onSubmit={handleLogin} className="login-form">
    <label htmlFor="email">Email address</label>
    <input
      id="email"
      type="email"
      autoComplete="username"
      placeholder="you@example.com"
      value={email}
      onChange={(event) => setEmail(event.target.value)}
      required
    />

    <label htmlFor="password">Password</label>
    <input
      id="password"
      type="password"
      autoComplete={isSignup ? "new-password" : "current-password"}
      value={password}
      onChange={(event) => setPassword(event.target.value)}
      required
    />

    {error && <p className="form-error" role="alert">{error}</p>}

    <button className="primary-button" type="submit" disabled={busy}>
      {isSignup ? "Create account" : "Sign in to workspace"}
    </button>
  </form>

  <button
    className="google-button"
    type="button"
    onClick={handleGoogleLogin}
    disabled={busy}
  >
    Continue with Google
  </button>

  <p className="account-switch">
    {isSignup ? "Already have an account?" : "New to Store Builder?"}{" "}
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        setIsSignup(!isSignup);
        setPassword("");
        setError("");
      }}
    >
      {isSignup ? "Sign in" : "Create an account"}
    </button>
  </p>
</section>
        </main>
        <section className="builder-guide" id="how-it-works">
          <div className="guide-photos">
            <img loading="lazy" src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=700&q=80" alt="Inside a clothing shop" />
            <img loading="lazy" src="https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=700&q=80" alt="Independent retail shop" />
          </div>
          <div>
            <h2>From your shop to their screen.</h2>
            <ol><li>Add your products</li><li>Tell your story</li><li>Publish and take collection orders</li></ol>
            <a href="#merchant-access" onClick={() => { setIsSignup(true); setPassword(""); setError(""); }}>Create your store →</a>
          </div>
        </section>
        </>
      )}
      <MainFooter signedIn={Boolean(user)} onAccess={signup => {
        setIsSignup(signup);
        setPassword("");
        setError("");
        document.getElementById("email")?.focus();
      }} />
    </div>
  );
}