import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/bricolage-grotesque/600.css';
import '@fontsource/bricolage-grotesque/800.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './styles.css';
import App from './App.jsx';
import { AuthProvider } from './auth.jsx';
import { PaymentConfigProvider } from './paymentConfig.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <PaymentConfigProvider>
          <App />
        </PaymentConfigProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
