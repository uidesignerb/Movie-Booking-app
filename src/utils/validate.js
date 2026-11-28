'use strict';

const mongoose = require('mongoose');
const { HttpError } = require('./http');

const isId = (v) => typeof v === 'string' && mongoose.isValidObjectId(v) && /^[a-f0-9]{24}$/i.test(v);

function requireId(value, label = 'id') {
  if (!isId(value)) throw new HttpError(400, `Invalid ${label}.`);
  return value;
}

function str(body, key, { required = true, max = 500, min = 1 } = {}) {
  const v = body[key];
  if (v === undefined || v === null || v === '') {
    if (required) throw new HttpError(400, `${key} is required.`);
    return undefined;
  }
  if (typeof v !== 'string') throw new HttpError(400, `${key} must be text.`);
  const t = v.trim();
  if (t.length < min || t.length > max) throw new HttpError(400, `${key} must be ${min}-${max} characters.`);
  return t;
}

function num(body, key, { required = true, min = -Infinity, max = Infinity, integer = true } = {}) {
  const raw = body[key];
  if (raw === undefined || raw === null || raw === '') {
    if (required) throw new HttpError(400, `${key} is required.`);
    return undefined;
  }
  const v = Number(raw);
  if (!Number.isFinite(v) || (integer && !Number.isInteger(v)) || v < min || v > max) {
    throw new HttpError(400, `${key} must be a number between ${min} and ${max}.`);
  }
  return v;
}

const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const isTime = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const isEmail = (s) => typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

module.exports = { isId, requireId, str, num, isDate, isTime, isEmail };
