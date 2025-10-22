import React, { useState, useEffect } from 'react';
import axios from 'axios';

interface Transaction {
  id: string;
  sessionId: string;
  walletAddress: string;
  status: string;
  txHash?: string;
  amount: string;
  symbol: string;
  createdAt: string;
  settledAt?: string;
}

interface TransactionHistoryProps {
  walletAddress: string;
}

export const TransactionHistory: React.FC<TransactionHistoryProps> = ({ walletAddress }) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'confirmed' | 'failed'>('all');

  const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000';
  const API_KEY = process.env.REACT_APP_API_KEY || 'mk_test_1234567890abcdef';

  useEffect(() => {
    fetchTransactions();
    const interval = setInterval(fetchTransactions, 10000); // Refresh every 10s
    return () => clearInterval(interval);
  }, [walletAddress]);

  const fetchTransactions = async () => {
    try {
      const response = await axios.get(
        `${API_URL}/api/orders/history`,
        {
          params: { walletAddress },
          headers: { 'X-API-Key': API_KEY }
        }
      );
      setTransactions(response.data);
    } catch (error) {
      console.error('Failed to fetch transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string): string => {
    switch (status.toUpperCase()) {
      case 'CONFIRMED':
      case 'COMPLETED':
        return '#4CAF50';
      case 'PENDING':
      case 'CONFIRMING':
        return '#ff9800';
      case 'FAILED':
        return '#f44336';
      default:
        return '#666';
    }
  };

  const formatDate = (date: string): string => {
    return new Date(date).toLocaleString();
  };

  const formatAmount = (amount: string): string => {
    return parseFloat(amount).toFixed(4);
  };

  const filteredTransactions = transactions.filter(tx => {
    if (filter === 'all') return true;
    return tx.status.toLowerCase() === filter;
  });

  if (loading) {
    return (
      <div className="transaction-history loading">
        <div className="spinner"></div>
        <p>Loading transactions...</p>
      </div>
    );
  }

  return (
    <div className="transaction-history">
      <div className="history-header">
        <h3>Transaction History</h3>
        <div className="filter-buttons">
          {['all', 'pending', 'confirmed', 'failed'].map((f) => (
            <button
              key={f}
              className={`filter-btn ${filter === f ? 'active' : ''}`}
              onClick={() => setFilter(f as any)}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {filteredTransactions.length === 0 ? (
        <div className="no-transactions">
          <p>No transactions found</p>
        </div>
      ) : (
        <div className="transaction-list">
          {filteredTransactions.map((tx) => (
            <div key={tx.id} className="transaction-item">
              <div className="tx-main">
                <div className="tx-amount">
                  <strong>{formatAmount(tx.amount)} {tx.symbol}</strong>
                  <span
                    className="tx-status"
                    style={{ color: getStatusColor(tx.status) }}
                  >
                    {tx.status}
                  </span>
                </div>
                <div className="tx-date">
                  {formatDate(tx.createdAt)}
                </div>
              </div>

              {tx.txHash && (
                <div className="tx-hash">
                  <span>TX: </span>
                  <a
                    href={`https://etherscan.io/tx/${tx.txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {tx.txHash.substring(0, 10)}...{tx.txHash.substring(tx.txHash.length - 8)}
                  </a>
                </div>
              )}

              <div className="tx-id">
                Session: {tx.sessionId.substring(0, 8)}...
              </div>
            </div>
          ))}
        </div>
      )}

      <style jsx>{`
        .transaction-history {
          background: white;
          border-radius: 12px;
          padding: 20px;
        }

        .transaction-history.loading {
          text-align: center;
          padding: 60px 20px;
        }

        .spinner {
          border: 4px solid #f3f3f3;
          border-top: 4px solid #4CAF50;
          border-radius: 50%;
          width: 40px;
          height: 40px;
          animation: spin 1s linear infinite;
          margin: 0 auto 20px;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .history-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
        }

        .history-header h3 {
          margin: 0;
          color: #333;
        }

        .filter-buttons {
          display: flex;
          gap: 10px;
        }

        .filter-btn {
          padding: 6px 12px;
          border: 1px solid #ddd;
          background: white;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.3s;
          font-size: 14px;
        }

        .filter-btn:hover {
          background: #f5f5f5;
        }

        .filter-btn.active {
          background: #4CAF50;
          color: white;
          border-color: #4CAF50;
        }

        .no-transactions {
          text-align: center;
          padding: 40px;
          color: #666;
        }

        .transaction-list {
          display: flex;
          flex-direction: column;
          gap: 15px;
        }

        .transaction-item {
          padding: 15px;
          border: 1px solid #e0e0e0;
          border-radius: 8px;
          transition: all 0.3s;
        }

        .transaction-item:hover {
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }

        .tx-main {
          display: flex;
          justify-content: space-between;
          margin-bottom: 10px;
        }

        .tx-amount {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .tx-amount strong {
          color: #333;
        }

        .tx-status {
          font-size: 12px;
          font-weight: 600;
          text-transform: uppercase;
        }

        .tx-date {
          color: #666;
          font-size: 14px;
        }

        .tx-hash {
          margin-bottom: 5px;
          font-size: 13px;
          color: #666;
        }

        .tx-hash a {
          color: #4CAF50;
          text-decoration: none;
        }

        .tx-hash a:hover {
          text-decoration: underline;
        }

        .tx-id {
          font-size: 12px;
          color: #999;
        }
      `}</style>
    </div>
  );
};