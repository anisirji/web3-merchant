import React, { useState, useEffect } from 'react';
import axios from 'axios';

interface ChainHealth {
  chain: string;
  connected: boolean;
  blockNumber: number;
  gasPrice?: string;
  congestion?: string;
  responseTime: number;
}

interface Metrics {
  activeOrders: number;
  pendingSettlements: number;
  completedSettlements24h: number;
  failedSettlements24h: number;
  totalVolume24h: number;
  averageSettlementTime: number;
  chainHealth: Record<string, ChainHealth>;
  alerts: any[];
}

export const SystemStatus: React.FC = () => {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000';
  const API_KEY = process.env.REACT_APP_API_KEY || 'mk_test_1234567890abcdef';

  useEffect(() => {
    fetchMetrics();

    if (autoRefresh) {
      const interval = setInterval(fetchMetrics, 5000); // Refresh every 5s
      return () => clearInterval(interval);
    }
  }, [autoRefresh]);

  const fetchMetrics = async () => {
    try {
      const response = await axios.get(
        `${API_URL}/monitoring/metrics`,
        {
          headers: { 'X-API-Key': API_KEY }
        }
      );
      setMetrics(response.data);
    } catch (error) {
      console.error('Failed to fetch metrics:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatVolume = (volume: number): string => {
    if (volume > 1000000) {
      return `$${(volume / 1000000).toFixed(2)}M`;
    } else if (volume > 1000) {
      return `$${(volume / 1000).toFixed(2)}K`;
    }
    return `$${volume.toFixed(2)}`;
  };

  const formatTime = (seconds: number): string => {
    if (seconds < 60) {
      return `${seconds.toFixed(0)}s`;
    }
    return `${(seconds / 60).toFixed(1)}m`;
  };

  if (loading) {
    return (
      <div className="system-status loading">
        <div className="spinner"></div>
        <p>Loading system status...</p>
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="system-status error">
        <p>Failed to load system status</p>
      </div>
    );
  }

  return (
    <div className="system-status">
      <div className="status-header">
        <h3>System Status</h3>
        <label className="auto-refresh">
          <input
            type="checkbox"
            checked={autoRefresh}
            onChange={(e) => setAutoRefresh(e.target.checked)}
          />
          Auto-refresh
        </label>
      </div>

      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-label">Active Orders</div>
          <div className="metric-value">{metrics.activeOrders}</div>
        </div>

        <div className="metric-card">
          <div className="metric-label">Pending Settlements</div>
          <div className="metric-value">{metrics.pendingSettlements}</div>
        </div>

        <div className="metric-card">
          <div className="metric-label">24h Volume</div>
          <div className="metric-value">{formatVolume(metrics.totalVolume24h)}</div>
        </div>

        <div className="metric-card">
          <div className="metric-label">Avg Settlement Time</div>
          <div className="metric-value">{formatTime(metrics.averageSettlementTime)}</div>
        </div>

        <div className="metric-card">
          <div className="metric-label">24h Completed</div>
          <div className="metric-value success">{metrics.completedSettlements24h}</div>
        </div>

        <div className="metric-card">
          <div className="metric-label">24h Failed</div>
          <div className="metric-value error">{metrics.failedSettlements24h}</div>
        </div>
      </div>

      <div className="chain-status">
        <h4>Network Status</h4>
        <div className="chain-grid">
          {Object.values(metrics.chainHealth).map((chain) => (
            <div key={chain.chain} className="chain-card">
              <div className="chain-header">
                <span className="chain-name">{chain.chain}</span>
                <span className={`status-dot ${chain.connected ? 'connected' : 'disconnected'}`}></span>
              </div>
              <div className="chain-details">
                <div className="detail">
                  <span>Block:</span>
                  <span>{chain.blockNumber.toLocaleString()}</span>
                </div>
                {chain.gasPrice && (
                  <div className="detail">
                    <span>Gas:</span>
                    <span>{chain.gasPrice} Gwei</span>
                  </div>
                )}
                {chain.congestion && (
                  <div className="detail">
                    <span>Network:</span>
                    <span className={`congestion-${chain.congestion}`}>
                      {chain.congestion}
                    </span>
                  </div>
                )}
                <div className="detail">
                  <span>Response:</span>
                  <span>{chain.responseTime}ms</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {metrics.alerts && metrics.alerts.length > 0 && (
        <div className="alerts-section">
          <h4>Active Alerts</h4>
          <div className="alerts-list">
            {metrics.alerts.map((alert, index) => (
              <div key={index} className={`alert alert-${alert.severity}`}>
                <div className="alert-header">
                  <span className="alert-type">{alert.type}</span>
                  <span className="alert-time">
                    {new Date(alert.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div className="alert-message">{alert.message}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <style jsx>{`
        .system-status {
          background: white;
          border-radius: 12px;
          padding: 20px;
        }

        .system-status.loading {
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

        .status-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
        }

        .status-header h3 {
          margin: 0;
          color: #333;
        }

        .auto-refresh {
          display: flex;
          align-items: center;
          gap: 5px;
          font-size: 14px;
          color: #666;
        }

        .metrics-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 15px;
          margin-bottom: 30px;
        }

        .metric-card {
          background: #f9f9f9;
          padding: 15px;
          border-radius: 8px;
          text-align: center;
        }

        .metric-label {
          color: #666;
          font-size: 12px;
          margin-bottom: 5px;
        }

        .metric-value {
          color: #333;
          font-size: 24px;
          font-weight: 600;
        }

        .metric-value.success {
          color: #4CAF50;
        }

        .metric-value.error {
          color: #f44336;
        }

        .chain-status h4 {
          margin-bottom: 15px;
          color: #333;
        }

        .chain-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 15px;
          margin-bottom: 30px;
        }

        .chain-card {
          border: 1px solid #e0e0e0;
          border-radius: 8px;
          padding: 15px;
        }

        .chain-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 10px;
        }

        .chain-name {
          font-weight: 600;
          color: #333;
          text-transform: capitalize;
        }

        .status-dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
        }

        .status-dot.connected {
          background: #4CAF50;
        }

        .status-dot.disconnected {
          background: #f44336;
        }

        .chain-details {
          font-size: 13px;
        }

        .detail {
          display: flex;
          justify-content: space-between;
          margin-bottom: 5px;
          color: #666;
        }

        .congestion-low {
          color: #4CAF50;
        }

        .congestion-medium {
          color: #ff9800;
        }

        .congestion-high {
          color: #f44336;
        }

        .alerts-section h4 {
          margin-bottom: 15px;
          color: #333;
        }

        .alerts-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .alert {
          padding: 12px;
          border-radius: 8px;
          border-left: 4px solid;
        }

        .alert-info {
          background: #e3f2fd;
          border-color: #2196F3;
        }

        .alert-warning {
          background: #fff3e0;
          border-color: #ff9800;
        }

        .alert-error {
          background: #ffebee;
          border-color: #f44336;
        }

        .alert-critical {
          background: #fce4ec;
          border-color: #e91e63;
        }

        .alert-header {
          display: flex;
          justify-content: space-between;
          margin-bottom: 5px;
        }

        .alert-type {
          font-size: 12px;
          font-weight: 600;
          text-transform: uppercase;
        }

        .alert-time {
          font-size: 12px;
          color: #666;
        }

        .alert-message {
          font-size: 14px;
          color: #333;
        }
      `}</style>
    </div>
  );
};