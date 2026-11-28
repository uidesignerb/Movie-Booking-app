'use strict';

// All amounts are computed on the server, in paise. The client only displays them.
const CONVENIENCE_RATE = 0.04; // 4% booking fee (fictional, shown in the price breakdown)
const GST_ON_FEE = 0.18; // 18% GST applies to the convenience fee

function priceFor(ticketPriceRupees, seatCount, currency) {
  const ticketPrice = Math.round(ticketPriceRupees * 100);
  const subtotal = ticketPrice * seatCount;
  const convenienceFee = Math.round(subtotal * CONVENIENCE_RATE);
  const gst = Math.round(convenienceFee * GST_ON_FEE);
  return { ticketPrice, subtotal, convenienceFee, gst, total: subtotal + convenienceFee + gst, currency };
}

module.exports = { priceFor, CONVENIENCE_RATE, GST_ON_FEE };
