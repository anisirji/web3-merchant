import React, { useState, useEffect } from 'react';
import { WalletConnect } from './components/WalletConnect';
import { PaymentCheckout } from './components/PaymentCheckout';
import { TransactionHistory } from './components/TransactionHistory';
import { SystemStatus } from './components/SystemStatus';
import { SupportedChain } from './config/chains.config';
import axios from 'axios';

function App() {
  const [walletConnected, setWalletConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState<string>('');
  const [selectedChain, setSelectedChain] = useState<SupportedChain>(SupportedChain.ETHEREUM);
  const [activeTab, setActiveTab] = useState<'payment' | 'history' | 'status'>('payment');
  const [systemHealth, setSystemHealth] = useState<any>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error', message: string } | null>(null);

  const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000';

  // Fetch system health on mount
  useEffect(() => {
    fetchSystemHealth();
    const interval = setInterval(fetchSystemHealth, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const fetchSystemHealth = async () => {
    try {
      const response = await axios.get(`${API_URL}/monitoring/health`);
      setSystemHealth(response.data);
    } catch (error) {
      console.error('Failed to fetch system health:', error);
    }
  };

  const handleWalletConnect = (address: string, chain: SupportedChain) => {
    setWalletAddress(address);
    setSelectedChain(chain);
    setWalletConnected(true);
    showNotification('success', `Wallet connected: ${address.substring(0, 8)}...`);
  };

  const handleWalletDisconnect = () => {
    setWalletAddress('');
    setWalletConnected(false);
    showNotification('success', 'Wallet disconnected');
  };

  const handlePaymentSuccess = (txHash: string) => {
    showNotification('success', `Payment successful! TX: ${txHash.substring(0, 10)}...`);
    setActiveTab('history');
  };

  const handlePaymentError = (error: string) => {
    showNotification('error', error);
  };

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="container">
          <div className="header-content">
            <div className="logo">
              <h1>🔗 Crypto Merchant</h1>
              <span className="subtitle">Multi-Chain Payment Gateway</span>
            </div>

            <div className="header-actions">
              {systemHealth && (
                <div className={`health-indicator ${systemHealth.status}`}>
                  <span className="dot"></span>
                  <span>{systemHealth.status}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="app-main">
        <div className="container">
          {notification && (
            <div className={`notification ${notification.type}`}>
              {notification.message}
            </div>
          )}

          <div className="wallet-section">
            <WalletConnect
              onConnect={handleWalletConnect}
              onDisconnect={handleWalletDisconnect}
            />
          </div>

          {walletConnected && (
            <>
              <div className="tabs">
                <button
                  className={`tab ${activeTab === 'payment' ? 'active' : ''}`}
                  onClick={() => setActiveTab('payment')}
                >
                  💳 Make Payment
                </button>
                <button
                  className={`tab ${activeTab === 'history' ? 'active' : ''}`}
                  onClick={() => setActiveTab('history')}
                >
                  📜 Transaction History
                </button>
                <button
                  className={`tab ${activeTab === 'status' ? 'active' : ''}`}
                  onClick={() => setActiveTab('status')}
                >
                  📊 System Status
                </button>
              </div>

              <div className="tab-content">
                {activeTab === 'payment' && (
                  <PaymentCheckout
                    walletAddress={walletAddress}
                    chain={selectedChain}
                    onSuccess={handlePaymentSuccess}
                    onError={handlePaymentError}
                  />
                )}

                {activeTab === 'history' && (
                  <TransactionHistory
                    walletAddress={walletAddress}
                  />
                )}

                {activeTab === 'status' && (
                  <SystemStatus />
                )}
              </div>
            </>
          )}

          {!walletConnected && (
            <div className="welcome-section">
              <h2>Welcome to Crypto Merchant</h2>
              <p>Connect your wallet to start making multi-chain payments</p>

              <div className="features">
                <div className="feature">
                  <span className="icon">🌐</span>
                  <h3>Multi-Chain Support</h3>
                  <p>Ethereum, BSC, Polygon, Avalanche & Solana</p>
                </div>

                <div className="feature">
                  <span className="icon">💱</span>
                  <h3>Best Rates</h3>
                  <p>Live prices from Binance with minimal slippage</p>
                </div>

                <div className="feature">
                  <span className="icon">🔒</span>
                  <h3>Secure</h3>
                  <p>Non-custodial with MetaMask integration</p>
                </div>

                <div className="feature">
                  <span className="icon">⚡</span>
                  <h3>Fast Settlement</h3>
                  <p>Automated settlement to merchant wallets</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="app-footer">
        <div className="container">
          <p>© 2024 Crypto Merchant. Built with React, NestJS & Binance API</p>
          <div className="footer-links">
            <a href="/api-docs" target="_blank">API Docs</a>
            <a href="/monitoring/metrics" target="_blank">Metrics</a>
            <a href="https://github.com" target="_blank">GitHub</a>
          </div>
        </div>
      </footer>

      <style jsx>{`
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        .app {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        }

        .container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 0 20px;
          width: 100%;
        }

        .app-header {
          background: rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(10px);
          padding: 20px 0;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }

        .header-content {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .logo h1 {
          color: white;
          font-size: 28px;
          margin-bottom: 5px;
        }

        .subtitle {
          color: rgba(255, 255, 255, 0.8);
          font-size: 14px;
        }

        .health-indicator {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          background: rgba(255, 255, 255, 0.2);
          border-radius: 20px;
          color: white;
          font-size: 14px;
        }

        .health-indicator .dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #4CAF50;
        }

        .health-indicator.degraded .dot {
          background: #ff9800;
        }

        .health-indicator.unhealthy .dot {
          background: #f44336;
        }

        .app-main {
          flex: 1;
          padding: 40px 0;
        }

        .notification {
          padding: 15px;
          border-radius: 8px;
          margin-bottom: 20px;
          text-align: center;
          color: white;
          animation: slideIn 0.3s ease;
        }

        .notification.success {
          background: #4CAF50;
        }

        .notification.error {
          background: #f44336;
        }

        @keyframes slideIn {
          from {
            transform: translateY(-20px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }

        .wallet-section {
          margin-bottom: 30px;
        }

        .tabs {
          display: flex;
          gap: 10px;
          margin-bottom: 20px;
          background: rgba(255, 255, 255, 0.1);
          padding: 10px;
          border-radius: 12px;
        }

        .tab {
          flex: 1;
          padding: 12px;
          background: transparent;
          color: rgba(255, 255, 255, 0.7);
          border: 1px solid rgba(255, 255, 255, 0.2);
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.3s;
          font-size: 16px;
        }

        .tab:hover {
          background: rgba(255, 255, 255, 0.1);
          color: white;
        }

        .tab.active {
          background: rgba(255, 255, 255, 0.2);
          color: white;
          border-color: rgba(255, 255, 255, 0.4);
        }

        .welcome-section {
          text-align: center;
          color: white;
          padding: 60px 20px;
        }

        .welcome-section h2 {
          font-size: 36px;
          margin-bottom: 10px;
        }

        .welcome-section p {
          font-size: 18px;
          opacity: 0.9;
          margin-bottom: 50px;
        }

        .features {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 30px;
          margin-top: 40px;
        }

        .feature {
          background: rgba(255, 255, 255, 0.1);
          padding: 30px;
          border-radius: 12px;
          backdrop-filter: blur(10px);
        }

        .feature .icon {
          font-size: 48px;
          display: block;
          margin-bottom: 20px;
        }

        .feature h3 {
          font-size: 20px;
          margin-bottom: 10px;
          color: white;
        }

        .feature p {
          font-size: 14px;
          color: rgba(255, 255, 255, 0.8);
        }

        .app-footer {
          background: rgba(0, 0, 0, 0.2);
          padding: 30px 0;
          color: rgba(255, 255, 255, 0.8);
        }

        .app-footer .container {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .footer-links {
          display: flex;
          gap: 20px;
        }

        .footer-links a {
          color: rgba(255, 255, 255, 0.8);
          text-decoration: none;
          transition: color 0.3s;
        }

        .footer-links a:hover {
          color: white;
        }

        @media (max-width: 768px) {
          .features {
            grid-template-columns: 1fr;
          }

          .tabs {
            flex-direction: column;
          }

          .app-footer .container {
            flex-direction: column;
            gap: 20px;
            text-align: center;
          }
        }
      `}</style>
    </div>
  );
}

export default App;