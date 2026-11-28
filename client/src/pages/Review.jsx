import { Link } from 'react-router-dom';
import { DemoButtons } from './Login.jsx';
import ModeBadge from '../components/ModeBadge.jsx';

export default function Review() {
  return (
    <main className="page narrow review" id="main">
      <h1 className="page-title">Reviewer guide</h1>
      <p className="lede">Everything here uses fictional sample data. You never need a real email, card or phone number.</p>
      <ModeBadge block />
      <section aria-labelledby="r1">
        <h2 id="r1">Book a ticket as a moviegoer</h2>
        <ol className="walk">
          <li>Browse <Link to="/">Movies</Link> without signing in. Change the date strip, or filter by language, genre or theatre.</li>
          <li>Open a movie and pick a showtime. Harbourline Screens' 8:45 PM show is always sold out, so you can see that state.</li>
          <li>Pick seats on the map (tap, or use the arrow keys and Space). The price updates as you go.</li>
          <li>Press Hold, then sign in with “Continue as demo moviegoer”. Your pick is kept.</li>
          <li>Review the price breakdown and press Pay now. Try Decline first to see a failed payment, then try again and approve.</li>
          <li>The ticket page shows your booking code, seats and an Add to calendar button.</li>
        </ol>
      </section>
      <section aria-labelledby="r2">
        <h2 id="r2">Check the safety rules</h2>
        <ul className="walk plain">
          <li>Open the same show in a second browser or private window as another account. Seats you hold show as “someone is paying” and cannot be picked.</li>
          <li>Signed in as the moviegoer, open <code>/admin</code>: the page and the server both refuse.</li>
          <li>As the demo admin, approve or block the waiting Northbank Screens request. Sample cinemas cannot be taken offline by demo accounts.</li>
          <li>As the demo theatre partner, open Theatres, manage an approved theatre and add a show.</li>
        </ul>
      </section>
      <section aria-labelledby="r3">
        <h2 id="r3">Demo accounts</h2>
        <DemoButtons compact />
        <p className="fineprint">The free hosting plan sleeps after 15 minutes without visitors. The first page load after that can take up to a minute.</p>
      </section>
    </main>
  );
}
