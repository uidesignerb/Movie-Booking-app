import { Route, Routes } from 'react-router-dom';
import Header from './components/Header.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import { NotFound } from './components/States.jsx';
import Home from './pages/Home.jsx';
import MovieDetail from './pages/MovieDetail.jsx';
import SeatSelect from './pages/SeatSelect.jsx';
import Checkout from './pages/Checkout.jsx';
import PaymentReturn from './pages/PaymentReturn.jsx';
import SimulatedPay from './pages/SimulatedPay.jsx';
import Ticket from './pages/Ticket.jsx';
import MyTickets from './pages/MyTickets.jsx';
import Login from './pages/Login.jsx';
import Partner from './pages/Partner.jsx';
import Admin from './pages/Admin.jsx';
import Review from './pages/Review.jsx';

export default function App() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/movies/:movieId" element={<MovieDetail />} />
        <Route path="/shows/:showId" element={<SeatSelect />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Login mode="register" />} />
        <Route path="/review" element={<Review />} />
        <Route path="/bookings/:bookingId/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
        <Route path="/bookings/:bookingId/return" element={<RequireAuth><PaymentReturn /></RequireAuth>} />
        <Route path="/bookings/:bookingId" element={<RequireAuth><Ticket /></RequireAuth>} />
        <Route path="/pay/simulated/:sessionId" element={<RequireAuth><SimulatedPay /></RequireAuth>} />
        <Route path="/me/tickets" element={<RequireAuth><MyTickets /></RequireAuth>} />
        <Route path="/partner" element={<RequireAuth><Partner /></RequireAuth>} />
        <Route path="/admin" element={<RequireAuth admin><Admin /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <footer className="site-footer">
        <p>Reelbay is a student capstone (Scaler Module 14) with fictional movies, theatres and people. Payments run in Stripe test mode or a labelled simulation; no real money moves.</p>
      </footer>
    </>
  );
}
