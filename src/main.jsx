import React from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App.jsx';
import TicketCheckout from './components/tickets/TicketCheckout.jsx';
import MyPass from './components/tickets/MyPass.jsx';
import PassView from './components/tickets/PassView.jsx';
import './style.css';

// Public pages live at /buy and /my-pass. Everything else is the admin app (login required).
const path = window.location.pathname.replace(/\/+$/, '');
const page = path === '/buy' ? <TicketCheckout /> : path === '/my-pass' ? (new URLSearchParams(window.location.search).get('pass') ? <PassView token={new URLSearchParams(window.location.search).get('pass')} /> : <MyPass />) : <App />;
createRoot(document.getElementById('root')).render(<React.StrictMode>{page}<Analytics /></React.StrictMode>);
