import { rupees } from '../format.js';

export default function PriceBreakdown({ pricing, seatCount }) {
  if (!pricing) return null;
  return (
    <table className="price-table">
      <caption className="sr-only">Price breakdown</caption>
      <tbody>
        <tr><th scope="row">Tickets ({seatCount} × {rupees(pricing.ticketPrice)})</th><td>{rupees(pricing.subtotal)}</td></tr>
        <tr><th scope="row">Convenience fee (4%)</th><td>{rupees(pricing.convenienceFee)}</td></tr>
        <tr><th scope="row">GST on fee (18%)</th><td>{rupees(pricing.gst)}</td></tr>
      </tbody>
      <tfoot>
        <tr><th scope="row">Total</th><td>{rupees(pricing.total)}</td></tr>
      </tfoot>
    </table>
  );
}

// Same formula as the server, for the live estimate while seats are being picked.
export function estimate(ticketPriceRupees, count) {
  const ticketPrice = Math.round(ticketPriceRupees * 100);
  const subtotal = ticketPrice * count;
  const convenienceFee = Math.round(subtotal * 0.04);
  const gst = Math.round(convenienceFee * 0.18);
  return { ticketPrice, subtotal, convenienceFee, gst, total: subtotal + convenienceFee + gst };
}
