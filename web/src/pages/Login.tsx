import { useState, type FormEvent } from "react";
import { signIn, type Session } from "../auth";
import { PRODUCT, PRODUCT_THAI } from "../brand";
import { useCityData } from "../cityData";
import BoatMark from "../components/BoatMark";
import RiverScene from "../components/RiverScene";
import { Link, navigate } from "../router";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login({ onSignedIn }: { onSignedIn: (s: Session) => void }) {
  const data = useCityData();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return setError("Enter your work email and password.");
    if (!EMAIL_RE.test(email.trim())) return setError("That email address doesn't look right.");
    onSignedIn(signIn(email));
    navigate("/app#price");
  };

  const median = data?.stats.median_price ?? 1600;
  const listings = data?.stats.listings ?? 22930;

  return (
    <div className="neon n-login">
      <aside className="n-login-art">
        <RiverScene data={data} variant="compact" />
        <Link href="/" className="n-logo">
          <BoatMark size={30} />
          <span>{PRODUCT}<small lang="th">{PRODUCT_THAI}</small></span>
        </Link>
        <blockquote>
          <p>
            <strong className="c-mango">฿{median.toLocaleString()}</strong> is the median asking price across{" "}
            {listings.toLocaleString()} Bangkok listings.
          </p>
          <p className="n-quote-sub">The other half is where pricing gets interesting.</p>
        </blockquote>
      </aside>

      <main className="n-login-main">
        <form className="n-login-card" onSubmit={submit} noValidate>
          <h1>Welcome back to the market.</h1>
          <p className="n-login-sub">Sign in to {PRODUCT} and price new listings with your team.</p>

          <label htmlFor="email">Work email</label>
          <input id="email" type="email" autoComplete="email" inputMode="email" value={email}
                 onChange={(e) => { setEmail(e.target.value); setError(null); }}
                 aria-invalid={!!error && !EMAIL_RE.test(email.trim())} autoFocus />

          <label htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" value={password}
                 onChange={(e) => { setPassword(e.target.value); setError(null); }}
                 aria-invalid={!!error && !password} />

          {error && <p className="n-error" role="alert">{error}</p>}

          <button type="submit" className="n-btn n-btn-primary n-btn-block">Sign in <span aria-hidden="true">→</span></button>

          <p className="n-demo-note">
            <span className="n-pill">Pilot</span>
            Demo access: any email and password will sign you in on this device.
          </p>
          <Link href="/" className="n-back">← Back to home</Link>
        </form>
      </main>
    </div>
  );
}
