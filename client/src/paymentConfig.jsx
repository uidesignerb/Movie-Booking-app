import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const Ctx = createContext(null);
export function PaymentConfigProvider({ children }) {
  const [cfg, setCfg] = useState(null);
  useEffect(() => { api('/api/payments/config').then(setCfg).catch(() => setCfg(null)); }, []);
  return <Ctx.Provider value={cfg}>{children}</Ctx.Provider>;
}
export const usePaymentConfig = () => useContext(Ctx);
