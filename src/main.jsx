import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import TicketCheckout from './components/tickets/TicketCheckout.jsx';
import './style.css';

createRoot(document.getElementById('root')).render(<React.StrictMode>{window.location.pathname.replace(/\/+$/, '') === '/buy' ? <TicketCheckout /> : <App />}</React.StrictMode>);
