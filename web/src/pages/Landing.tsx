import { useRef, useState } from "react";
import { FIGURES, PRODUCT, PRODUCT_THAI, TAGLINE } from "../brand";
import { TIERS, useCityData } from "../cityData";
import BeforeAfter from "../components/BeforeAfter";
import BoatMark from "../components/BoatMark";
import CityGlow, { type Projector } from "../components/CityGlow";
import FeatureShowcase from "../components/FeatureShowcase";
import HeroPings from "../components/HeroPings";
import LiveTry from "../components/LiveTry";
import PriceSkyline from "../components/PriceSkyline";
import RiverScene from "../components/RiverScene";
import Ticker from "../components/Ticker";
import { useCountUp } from "../hooks/useCountUp";
import { useInView, useRevealAll } from "../hooks/useReveal";
import { Link } from "../router";

// Relative importance, from the ablation study in reports/model_card.md: how much worse the
// model gets (RMSE of log price) when each group of inputs is taken away.
const DRIVERS = [
  { name: "Size & capacity", detail: "How many guests it sleeps, how many bedrooms", delta: 0.071 },
  { name: "Amenities", detail: "Pool, gym, workspace, kitchen and the rest of the list", delta: 0.019 },
  { name: "Location", detail: "District, distance to the nearest BTS/MRT station", delta: 0.008 },
  { name: "Description", detail: "What the host writes about the place", delta: 0.003 },
  { name: "Who the host is", detail: "Superhost badge, verification, portfolio size", delta: -0.001 },
];
const MAX_DELTA = DRIVERS[0].delta;

const STOPS = [
  { n: "01", name: "Locate", color: "#35c2b9",
    text: "Drop a pin. We work out the district and how far the nearest BTS or MRT station is." },
  { n: "02", name: "Describe", color: "#8fa4ff",
    text: "Room type, guests, bedrooms, amenities and the listing text. Two minutes, no spreadsheets." },
  { n: "03", name: "Price", color: "#f4b54a",
    text: "A suggested nightly rate, the range it is likely to land in, and the closest comparable listings." },
  { n: "04", name: "Publish", color: "#e9774a",
    text: "Your analyst makes the call. Every decision is logged, so the model is judged on real outcomes." },
];

const FAQ = [
  { q: "Where does the data come from?",
    a: "Inside Airbnb's public snapshot of Bangkok (22 September 2026, CC BY 4.0): 22,930 listings in the training set. The model learns what hosts ask, not what guests end up paying." },
  { q: "How accurate is it?",
    a: "On listings and hosts it had never seen, the typical miss was 23%, against 37% for the district median. On an earlier market snapshot, 78.6% of real prices fell inside its 80% range." },
  { q: "Why is it a pilot?",
    a: "Before modelling we set a strict bar for average error, and the model is clearly better than the usual shortcut but does not meet it yet. So an analyst approves every price, and their decisions decide when it graduates." },
  { q: "Does it judge hosts?",
    a: "No. Host profile details turned out to add nothing to accuracy, and the plan is to drop them in the next version, so the suggestion depends on the property, not on who owns it." },
  { q: "Which listings is it weaker on?",
    a: "Hotel, shared and private rooms, listings above ฿3,000 (which it tends to under-price), and a handful of outer districts. Talat flags these on screen every time." },
  { q: "Why is it called Talat?",
    a: "Talat (ตลาด) is Thai for market. Every night Bangkok runs one big market for rooms, and every listing calls out a price. Talat reads that market so you can price a new listing the way a seasoned stall-keeper would." },
];

function StatsStrip({ listings }: { listings: number }) {
  const { ref, inView } = useInView<HTMLDivElement>(0.4);
  const a = useCountUp(listings, { start: inView, duration: 1400 });
  const b = useCountUp(26.9, { start: inView, duration: 1400 });
  const c = useCountUp(23, { start: inView, duration: 1400 });
  const d = useCountUp(80, { start: inView, duration: 1400 });
  return (
    <section className="n-stats" aria-label="Key figures">
      <div className="n-wrap n-stats-grid" ref={ref}>
        <div><strong aria-label={listings.toLocaleString()}>{Math.round(a).toLocaleString()}</strong><span>listings the model learned from</span></div>
        <div><strong className="c-teal" aria-label={FIGURES.improvementPct}>{b.toFixed(1)}%</strong><span>smaller pricing error than the district median</span></div>
        <div><strong className="c-mango" aria-label={FIGURES.typicalErrorPct}>{Math.round(c)}%</strong><span>typical miss on listings it had never seen</span></div>
        <div><strong className="c-pink" aria-label="80%">{Math.round(d)}%</strong><span>likely range shown next to every price</span></div>
      </div>
    </section>
  );
}

export default function Landing({ signedIn }: { signedIn: boolean }) {
  const data = useCityData();
  const listings = data?.stats.listings ?? 22930;
  const cta = signedIn ? { href: "/app#price", label: `Open ${PRODUCT}` } : { href: "/login", label: "Start pricing" };
  const projector = useRef<Projector | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  useRevealAll([data]);

  return (
    <div className="neon">
      <a className="skip-link" href="#main">Skip to content</a>

      <header className="n-nav">
        <div className="n-wrap n-nav-inner">
          <Link href="/" className="n-logo" aria-label={`${PRODUCT} home`}>
            <BoatMark size={30} />
            <span>{PRODUCT}<small lang="th">{PRODUCT_THAI}</small></span>
          </Link>
          <nav aria-label="Main" className="n-nav-links">
            <a href="#product">Product</a>
            <a href="#try">Try it</a>
            <a href="#features">Features</a>
            <a href="#data">The data</a>
            <a href="#faq">FAQ</a>
          </nav>
          <Link href={cta.href} className="n-btn n-btn-outline">
            {signedIn ? `Open ${PRODUCT}` : "Log in"}
          </Link>
        </div>
      </header>

      <main id="main">
        {/* ---------- hero: the floating market at dusk ---------- */}
        <section className="n-hero-river" aria-labelledby="hero-title">
          <RiverScene data={data}>
            <div className="n-wrap n-hero-copy">
              <p className="n-eyebrow"><span className="n-dot" aria-hidden="true" /> {PRODUCT} <span className="n-eyebrow-thai" lang="th">{PRODUCT_THAI}</span> · now in pilot</p>
              <h1 id="hero-title" className="n-display">
                Bangkok has always been a market.
                <em className="n-hero-accent"> Know your price.</em>
              </h1>
              <p className="n-lede">
                Every night, {listings.toLocaleString()} listings call out a price, from the riverside condos to the rooms
                off Sukhumvit. {PRODUCT} reads the whole market and tells a new listing what to ask, before it goes live.
              </p>
              <div className="n-cta-row">
                <Link href={cta.href} className="n-btn n-btn-primary">{cta.label} <span aria-hidden="true">→</span></Link>
                <a href="#try" className="n-btn n-btn-ghost">Try it live</a>
              </div>
            </div>
          </RiverScene>
          <p className="n-hero-note">The boats carry real asking prices from Bangkok listings. Hover one to stop it.</p>
        </section>

        {data && <Ticker data={data} />}

        {/* ---------- the name ---------- */}
        <section className="reveal n-section n-name" aria-labelledby="name-title">
          <div className="n-wrap n-name-grid">
            <div className="n-name-sign" aria-hidden="true">
              <span className="n-name-thai" lang="th">{PRODUCT_THAI}</span>
              <span className="n-name-reflect" lang="th">{PRODUCT_THAI}</span>
              <span className="n-name-say">ta·LÀAT</span>
            </div>
            <div>
              <p className="n-kicker">The name</p>
              <h2 id="name-title" className="n-h2">Talat <span className="n-name-def">(n.) Thai for market.</span></h2>
              <p className="n-sub">
                Walk any talat in Bangkok and the best stall-keepers can price anything at a glance: they know the street,
                the stall next door and what the crowd will pay tonight. {PRODUCT} gives that instinct to anyone pricing a
                room, using the whole city's market as its memory.
              </p>
              <ul className="n-stalls">
                <li><b className="c-teal">Read the stalls</b><span>the closest comparable listings, on a map</span></li>
                <li><b className="c-mango">Know the street</b><span>district, river and BTS/MRT distance</span></li>
                <li><b className="c-pink">Call your price</b><span>a suggestion and the range it should land in</span></li>
              </ul>
            </div>
          </div>
        </section>

        <StatsStrip listings={listings} />

        {/* ---------- the market from above ---------- */}
        <section id="above" className="reveal n-section n-above">
          <div className="n-wrap n-split n-split-center">
            <div>
              <p className="n-kicker">The market from above</p>
              <h2 className="n-h2">Every lantern is a listing.</h2>
              <p className="n-sub">
                {(data?.points.length ?? 12000).toLocaleString()} real Bangkok listings, lit by asking price, with the BTS and MRT
                lines that pull prices up around them. Watch a listing light up and call its price.
              </p>
              <ul className="n-legend" aria-label="Asking price per night">
                {TIERS.map((t) => (
                  <li key={t.label}><span style={{ background: t.color }} />{t.label}</li>
                ))}
              </ul>
            </div>
            <figure className="n-hero-map">
              <div className="n-map-frame">
                <CityGlow data={data} onProject={(p) => { projector.current = p; }} />
                <HeroPings data={data} projector={projector} />
                <span className="n-sign" aria-hidden="true">{PRODUCT_THAI}</span>
              </div>
            </figure>
          </div>
        </section>

        {/* ---------- product ---------- */}
        <section id="product" className="reveal n-section">
          <div className="n-wrap n-split">
            <div>
              <p className="n-kicker">The product</p>
              <h2 className="n-h2">A stall-keeper’s instinct, for people who price rooms for a living.</h2>
            </div>
            <div className="n-prose">
              <p>
                Pricing a new listing usually means scrolling neighbours on Airbnb and guessing. The obvious shortcut,
                the median for the district, misses by a lot, because a studio and a three-bedroom on the same soi are not
                the same product.
              </p>
              <p>
                {PRODUCT} prices the property, not the postcode. It weighs size, amenities, location and the description
                together, shows the comparables it is reasoning from, and flags the cases where you should trust it less.
              </p>
            </div>
          </div>

          <div className="n-wrap n-mock" aria-hidden="true">
            <div className="n-mock-bar"><i /><i /><i /><span>{PRODUCT} · Price a listing</span></div>
            <div className="n-mock-body">
              <div className="n-mock-col">
                <div className="n-mock-field"><em>Location</em>Khlong Toei · 380 m to BTS Asok</div>
                <div className="n-mock-field"><em>Room</em>Entire condo · 2 guests · 1 bedroom</div>
                <div className="n-mock-field"><em>Amenities</em>Pool · Gym · Wifi · Kitchen · +18</div>
              </div>
              <div className="n-mock-result">
                <em>Suggested price</em>
                <strong>฿1,850<small>/night</small></strong>
                <div className="n-mock-range"><span style={{ left: "22%", right: "30%" }} /><b style={{ left: "44%" }} /></div>
                <div className="n-mock-range-labels"><span>฿1,300</span><span>80% likely range</span><span>฿2,600</span></div>
              </div>
            </div>
          </div>
          <p className="n-wrap n-footnote">Illustrative example.</p>
        </section>

        {/* ---------- try it ---------- */}
        <section id="try" className="n-section reveal">
          <div className="n-wrap">
            <p className="n-kicker">Try it now</p>
            <h2 className="n-h2">Sketch a listing. Get a price in a heartbeat.</h2>
            <p className="n-sub">This is the live model, not a demo animation. Change anything and watch the price move.</p>
            {data && <LiveTry data={data} ctaHref={cta.href} />}
          </div>
        </section>

        {/* ---------- before / after ---------- */}
        <section className="n-section reveal">
          <div className="n-wrap n-split n-split-center">
            <div>
              <p className="n-kicker">Why not just use the median?</p>
              <h2 className="n-h2">Guessing from the neighbourhood misses by a third.</h2>
              <p className="n-sub">
                Drag the divider. Same listings, never seen in training: the district median typically lands 37% away from
                the real asking price. {PRODUCT} lands 23% away, because it prices the property, not the postcode.
              </p>
            </div>
            <BeforeAfter />
          </div>
        </section>

        {/* ---------- how it works ---------- */}
        <section id="how" className="reveal n-section">
          <div className="n-wrap">
            <p className="n-kicker">How it works</p>
            <h2 className="n-h2">Four stops from a new listing to a published price.</h2>
            <ol className="n-line">
              {STOPS.map((s) => (
                <li key={s.n} style={{ ["--stop" as string]: s.color }}>
                  <span className="n-stop" aria-hidden="true" />
                  <span className="n-stop-n">{s.n}</span>
                  <h3>{s.name}</h3>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ---------- features ---------- */}
        <section id="features" className="n-section reveal">
          <div className="n-wrap">
            <p className="n-kicker">Inside {PRODUCT}</p>
            <h2 className="n-h2">Everything a pricing analyst reaches for, in one screen.</h2>
            <FeatureShowcase />
            <p className="n-footnote">Illustrative screens.</p>
          </div>
        </section>

        {/* ---------- the data ---------- */}
        <section id="data" className="reveal n-section n-section-data">
          <div className="n-wrap">
            <p className="n-kicker">What the data says</p>
            <h2 className="n-h2">Half of Bangkok asks under ฿1,600 a night. The skyline is the other half.</h2>
            <p className="n-sub">
              Asking prices across {listings.toLocaleString()} listings, on a log scale. Most of the city sits in a tight
              band, then a thin tower of luxury listings climbs to ten, even a hundred, times the median. That tail is
              where a single number is most likely to be wrong, so it is where we show you the range.
            </p>
            <div className="n-skyline-frame">
              {data ? <PriceSkyline data={data} /> : <div className="n-skyline-empty">Loading the skyline…</div>}
            </div>

            <div className="n-drivers">
              <div>
                <h3 className="n-h3">What moves the price</h3>
                <p className="n-sub">
                  How much worse the model gets when each kind of information is taken away. Size dominates. Who the
                  host is adds nothing, so the next version will not use it. Scores are relative: size = 100.
                </p>
              </div>
              <ul className="n-bars">
                {DRIVERS.map((d) => (
                  <li key={d.name} className={d.delta <= 0 ? "is-zero" : ""}>
                    <div className="n-bar-label"><strong>{d.name}</strong><span>{d.detail}</span></div>
                    <div className="n-bar-track">
                      <span style={{ width: `${Math.max(0, d.delta / MAX_DELTA) * 100}%` }} />
                    </div>
                    <span className="n-bar-value">{d.delta <= 0 ? "none" : `${Math.round((d.delta / MAX_DELTA) * 100)}`}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ---------- honest ---------- */}
        <section id="honest" className="reveal n-section">
          <div className="n-wrap">
            <p className="n-kicker">Our approach</p>
            <h2 className="n-h2">We tell you when not to trust us.</h2>
            <div className="n-cards">
              <article className="n-card">
                <h3>A range, not just a number</h3>
                <p>Every suggestion comes with the band the real price should fall in four times out of five. On an
                  earlier market snapshot it held {FIGURES.rangeCoverage} of the time.</p>
              </article>
              <article className="n-card">
                <h3>Caution flags</h3>
                <p>Hotel, shared and private rooms are harder to price than whole homes. Above ฿3,000 we tend to price too low, so
                  treat the suggestion as a floor. We say so on the screen, every time.</p>
              </article>
              <article className="n-card">
                <h3>Seasons move the market</h3>
                <p>The same listings asked about 7% more in March than in September. We check against earlier snapshots
                  and retrain as the seasons turn.</p>
              </article>
              <article className="n-card">
                <h3>A person decides</h3>
                <p>{PRODUCT} is in a supervised pilot. An analyst approves every price, and their decisions are how we
                  measure whether the model earns more trust.</p>
              </article>
            </div>
          </div>
        </section>

        {/* ---------- FAQ ---------- */}
        <section id="faq" className="n-section reveal">
          <div className="n-wrap n-split">
            <div>
              <p className="n-kicker">Questions</p>
              <h2 className="n-h2">The fine print, up front.</h2>
            </div>
            <div className="faq">
              {FAQ.map((f, i) => {
                const open = openFaq === i;
                return (
                  <div key={f.q} className={`faq-item ${open ? "open" : ""}`}>
                    <button type="button" aria-expanded={open} aria-controls={`faq-${i}`} onClick={() => setOpenFaq(open ? null : i)}>
                      {f.q}<span aria-hidden="true">+</span>
                    </button>
                    <div id={`faq-${i}`} className="faq-body" role="region" hidden={!open}><p>{f.a}</p></div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ---------- closing CTA ---------- */}
        <section className="reveal n-closing">
          <RiverScene data={data} variant="compact" />
          <div className="n-wrap n-closing-inner">
            <h2 className="n-display n-display-sm">The lanterns are lit. Price your listing <em className="n-hero-accent">tonight.</em></h2>
            <Link href={cta.href} className="n-btn n-btn-primary">{cta.label} <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      </main>

      <footer className="n-footer">
        <div className="n-wrap n-footer-inner">
          <div>
            <span className="n-logo n-logo-sm"><BoatMark size={20} animate={false} />{PRODUCT}</span>
            <p>{TAGLINE}. Built in Bangkok.</p>
            <a className="n-github" href="https://github.com/josephlopez205" target="_blank" rel="noreferrer">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
              </svg>
              github.com/josephlopez205
            </a>
          </div>
          <p className="n-attrib">
            Listing data: <a href="https://insideairbnb.com/" target="_blank" rel="noreferrer">Inside Airbnb</a>,
            Bangkok snapshot of 22 September 2026 (CC BY 4.0). Map data © OpenStreetMap contributors.
            Suggestions are advisory. © 2026 {PRODUCT}.
          </p>
        </div>
      </footer>
    </div>
  );
}
