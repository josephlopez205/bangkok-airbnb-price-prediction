import { type FormEvent } from "react";
import { DEMO_EMAIL, DEMO_PASSWORD, signIn, type Session } from "../auth";
import { PRODUCT, PRODUCT_THAI } from "../brand";
import { useCityData } from "../cityData";
import BoatMark from "../components/BoatMark";
import RiverScene from "../components/RiverScene";
import { Link, navigate } from "../router";

export default function Login({ onSignedIn }: { onSignedIn: (s: Session) => void }) {
  const data = useCityData();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSignedIn(signIn());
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
          <p className="n-login-sub">Sign in to {PRODUCT} with the shared demo account to price new listings.</p>

          <label htmlFor="email">Demo account</label>
          <input id="email" type="email" value={DEMO_EMAIL} readOnly autoComplete="off" />

          <label htmlFor="password">Password</label>
          <input id="password" type="password" value={DEMO_PASSWORD} readOnly autoComplete="off" />

          <button type="submit" className="n-btn n-btn-primary n-btn-block" autoFocus>
            Enter the demo <span aria-hidden="true">→</span>
          </button>

          <p className="n-demo-note">
            <span className="n-pill">Pilot</span>
            Sign-in isn't real yet, so everyone shares this demo account and no personal details
            are needed.
          </p>
          <Link href="/" className="n-back">← Back to home</Link>
        </form>
      </main>
    </div>
  );
}
