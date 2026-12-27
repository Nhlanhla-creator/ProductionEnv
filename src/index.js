import './utils/ownTabLogin'; // first: it decides which login and storage this tab uses
import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import IdleTimeoutModal from './smses/components/IdleTimeoutModal';
import reportWebVitals from './reportWebVitals';
import { PortfolioProvider } from 'context/PortfolioContext';
import { AuthProvider } from "./context/useAuth";
import "./utils/boostCohortBigScores";

// Lazy-load WhiteLabelApp so main BIG Marketplace downloads 0 bytes of white-label code
const WhiteLabelApp = lazy(() => import('./whitelabel/WhiteLabelApp'));

const searchParams =
  typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search)
    : null;

const isWhiteLabelSession = Boolean(
  searchParams &&
    searchParams.get('whitelabel') === 'true' &&
    searchParams.get('tenant')
);

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <PortfolioProvider>
      <AuthProvider>
        {isWhiteLabelSession ? (
          <Suspense fallback={null}>
            <WhiteLabelApp />
          </Suspense>
        ) : (
          <App />
        )}
      </AuthProvider>
      {!isWhiteLabelSession && <IdleTimeoutModal />}
    </PortfolioProvider>
  </React.StrictMode>,
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
