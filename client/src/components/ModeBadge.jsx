import { usePaymentConfig } from '../paymentConfig.jsx';

// Makes the payment mode impossible to miss: Stripe TEST mode or the simulated fallback.
export default function ModeBadge({ block = false }) {
  const cfg = usePaymentConfig();
  if (!cfg) return null;
  if (cfg.mode === 'stripe') {
    return (
      <p className={`mode-badge test ${block ? 'block' : ''}`}>
        <strong>Stripe test mode.</strong> No real money moves. Use card 4242 4242 4242 4242, any future date and any CVC.
      </p>
    );
  }
  return (
    <p className={`mode-badge sim ${block ? 'block' : ''}`}>
      <strong>Simulated payment.</strong> Stripe keys are not configured on this server, so a built-in practice checkout is used. No card details are asked for and no money moves.
    </p>
  );
}
