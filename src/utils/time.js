'use strict';

// Show dates are Indian Standard Time calendar dates (UTC+05:30, no daylight saving).
const IST_OFFSET_MIN = 330;

function istDateString(d = new Date()) {
  const t = new Date(d.getTime() + IST_OFFSET_MIN * 60000);
  return t.toISOString().slice(0, 10);
}

function addDays(dateStr, days) {
  const t = new Date(`${dateStr}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}

function istToUtc(dateStr, timeStr) {
  return new Date(Date.parse(`${dateStr}T${timeStr}:00+05:30`));
}

module.exports = { istDateString, addDays, istToUtc };
