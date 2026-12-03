import Link from "next/link";
import { SearchForm } from "@/components/SearchForm";
import { FeaturedStays } from "@/components/FeaturedStays";

export default function HomePage() {
  return (
    <>
      <section className="home-hero">
        <div className="hero-inner page-width">
          <div className="hero-copy">
            <p className="hero-kicker">A little room to roam</p>
            <h1>Find your<br />place to <em>pause.</em></h1>
            <p className="hero-intro">Thoughtful stays, a clear price, and the details you need before you go.</p>
            <a className="hero-text-link" href="#stay-search">Start with a destination <span aria-hidden="true">↓</span></a>
          </div>
          <div className="hero-art" aria-hidden="true">
            <svg viewBox="0 0 520 390" role="presentation">
              <path className="art-contour" d="M31 278c62-87 133-106 197-87s100 8 137-57 70-69 125-80" />
              <path className="art-contour art-contour-two" d="M22 322c72-53 129-70 183-56s111 22 159-35 83-74 151-75" />
              <circle className="art-sun" cx="364" cy="99" r="57" />
              <path className="art-hill-back" d="M16 300 125 194l78 70 90-95 103 125 62-59 58 54v101H16z" />
              <path className="art-hill-front" d="m3 332 108-76 67 35 94-93 75 76 69-50 108 98v77H3z" />
              <path className="art-water" d="M56 347c44-15 93-16 141-4s88 18 139 5 88-18 133-5" />
              <path className="art-water" d="M104 367c31-8 62-8 94 0s68 13 102 2 68-11 100-2" />
              <circle className="art-marker" cx="249" cy="201" r="8" />
              <path className="art-route" d="M249 201c33 6 52-14 75-40s41-31 71-25" />
            </svg>
            <div className="art-note"><span className="art-note-dot" />Room to find your own pace</div>
          </div>
          <div className="hero-bottom-rule" />
        </div>
      </section>

      <section className="search-dock page-width" id="stay-search" aria-labelledby="search-title">
        <div className="section-heading search-heading">
          <div><p className="eyebrow">Make a little plan</p><h2 id="search-title">Where are you headed?</h2></div>
          <p>Every date, guest and room is checked against live availability.</p>
        </div>
        <SearchForm />
      </section>

      <section className="featured-section page-width" aria-labelledby="featured-title">
        <div className="section-heading">
          <div><p className="eyebrow">A good place to begin</p><h2 id="featured-title">Stays with room to breathe</h2></div>
          <Link className="text-link" href="/search">Explore all stays <span aria-hidden="true">↗</span></Link>
        </div>
        <FeaturedStays />
      </section>

      <section className="clarity-band">
        <div className="page-width clarity-inner">
          <div><p className="eyebrow eyebrow-light">The StayWise way</p><h2>The good details,<br />before you book.</h2></div>
          <div className="clarity-points">
            <article><span className="point-mark">01</span><div><h3>See the whole price</h3><p>Nightly rates, a clear demo fee, and the total before you pay.</p></div></article>
            <article><span className="point-mark">02</span><div><h3>Know your dates</h3><p>Availability is checked night by night, with checkout day kept free.</p></div></article>
            <article><span className="point-mark">03</span><div><h3>Book at your pace</h3><p>A temporary hold gives you time to review your stay before confirming.</p></div></article>
          </div>
        </div>
      </section>
    </>
  );
}
