import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { Connection, PublicKey } from '@solana/web3.js';
import { SupportedChain, CHAIN_CONFIGS } from '../config/chains.config';

interface WalletConnectProps {
  onConnect: (address: string, chain: SupportedChain) => void;
  onDisconnect: () => void;
}

export const WalletConnect: React.FC<WalletConnectProps> = ({ onConnect, onDisconnect }) => {
  const [connected, setConnected] = useState(false);
  const [address, setAddress] = useState<string>('');
  const [chain, setChain] = useState<SupportedChain>(SupportedChain.ETHEREUM);
  const [balance, setBalance] = useState<string>('0');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');

  // Check if MetaMask is installed
  const isMetaMaskInstalled = () => {
    const { ethereum } = window as any;
    return Boolean(ethereum && ethereum.isMetaMask);
  };

  // Check if Phantom (Solana) is installed
  const isPhantomInstalled = () => {
    const { solana } = window as any;
    return Boolean(solana && solana.isPhantom);
  };

  // Get current network
  const getCurrentNetwork = async (): Promise<SupportedChain | null> => {
    if (!isMetaMaskInstalled()) return null;

    const { ethereum } = window as any;
    const chainId = await ethereum.request({ method: 'eth_chainId' });
    const chainIdNum = parseInt(chainId, 16);

    const chainMap: Record<number, SupportedChain> = {
      1: SupportedChain.ETHEREUM,
      56: SupportedChain.BSC,
      137: SupportedChain.POLYGON,
      43114: SupportedChain.AVALANCHE,
    };

    return chainMap[chainIdNum] || null;
  };

  // Switch network
  const switchNetwork = async (targetChain: SupportedChain) => {
    if (!isMetaMaskInstalled()) {
      setError('MetaMask is not installed');
      return;
    }

    const config = CHAIN_CONFIGS[targetChain];
    if (!config.isEVM) {
      // For Solana, use Phantom
      if (targetChain === SupportedChain.SOLANA) {
        await connectSolana();
      }
      return;
    }

    const { ethereum } = window as any;

    try {
      await ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: `0x${config.chainId.toString(16)}` }],
      });
      setChain(targetChain);
    } catch (error: any) {
      // Chain not added to MetaMask, add it
      if (error.code === 4902) {
        try {
          await ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [{
              chainId: `0x${config.chainId.toString(16)}`,
              chainName: config.name,
              nativeCurrency: config.nativeCurrency,
              rpcUrls: [config.rpcUrl],
              blockExplorerUrls: [config.explorerUrl],
            }],
          });
          setChain(targetChain);
        } catch (addError) {
          setError('Failed to add network');
        }
      } else {
        setError('Failed to switch network');
      }
    }
  };

  // Connect to MetaMask (EVM chains)
  const connectMetaMask = async () => {
    if (!isMetaMaskInstalled()) {
      window.open('https://metamask.io/download/', '_blank');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const { ethereum } = window as any;

      // Request account access
      const accounts = await ethereum.request({
        method: 'eth_requestAccounts'
      });

      if (accounts.length > 0) {
        const address = accounts[0];
        setAddress(address);
        setConnected(true);

        // Get current network
        const currentChain = await getCurrentNetwork();
        if (currentChain) {
          setChain(currentChain);
          onConnect(address, currentChain);

          // Get balance
          await updateBalance(address, currentChain);
        }
      }
    } catch (error: any) {
      setError(error.message || 'Failed to connect');
    } finally {
      setLoading(false);
    }
  };

  // Connect to Phantom (Solana)
  const connectSolana = async () => {
    if (!isPhantomInstalled()) {
      window.open('https://phantom.app/', '_blank');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const { solana } = window as any;
      const response = await solana.connect();
      const address = response.publicKey.toString();

      setAddress(address);
      setConnected(true);
      setChain(SupportedChain.SOLANA);
      onConnect(address, SupportedChain.SOLANA);

      // Get balance
      await updateSolanaBalance(address);
    } catch (error: any) {
      setError(error.message || 'Failed to connect to Phantom');
    } finally {
      setLoading(false);
    }
  };

  // Update balance for EVM chains
  const updateBalance = async (address: string, chain: SupportedChain) => {
    if (!CHAIN_CONFIGS[chain].isEVM) return;

    try {
      const { ethereum } = window as any;
      const provider = new ethers.BrowserProvider(ethereum);
      const balance = await provider.getBalance(address);
      setBalance(ethers.formatEther(balance));
    } catch (error) {
      console.error('Failed to get balance:', error);
    }
  };

  // Update balance for Solana
  const updateSolanaBalance = async (address: string) => {
    try {
      const connection = new Connection(CHAIN_CONFIGS[SupportedChain.SOLANA].rpcUrl);
      const publicKey = new PublicKey(address);
      const balance = await connection.getBalance(publicKey);
      setBalance((balance / 1e9).toFixed(4)); // Convert lamports to SOL
    } catch (error) {
      console.error('Failed to get Solana balance:', error);
    }
  };

  // Disconnect wallet
  const disconnect = () => {
    setConnected(false);
    setAddress('');
    setBalance('0');
    onDisconnect();
  };

  // Listen for account changes
  useEffect(() => {
    if (!isMetaMaskInstalled()) return;

    const { ethereum } = window as any;

    const handleAccountsChanged = (accounts: string[]) => {
      if (accounts.length === 0) {
        disconnect();
      } else {
        setAddress(accounts[0]);
        updateBalance(accounts[0], chain);
      }
    };

    const handleChainChanged = (chainId: string) => {
      window.location.reload();
    };

    ethereum.on('accountsChanged', handleAccountsChanged);
    ethereum.on('chainChanged', handleChainChanged);

    return () => {
      ethereum.removeListener('accountsChanged', handleAccountsChanged);
      ethereum.removeListener('chainChanged', handleChainChanged);
    };
  }, [chain]);

  // Format address for display
  const formatAddress = (addr: string) => {
    return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;
  };

  return (
    <div className="wallet-connect">
      {!connected ? (
        <div className="connect-section">
          <h3>Connect Your Wallet</h3>

          <div className="wallet-options">
            <button
              onClick={connectMetaMask}
              disabled={loading}
              className="wallet-btn metamask"
            >
              <img src="/metamask-logo.svg" alt="MetaMask" />
              {loading ? 'Connecting...' : 'MetaMask'}
            </button>

            <button
              onClick={connectSolana}
              disabled={loading}
              className="wallet-btn phantom"
            >
              <img src="/phantom-logo.svg" alt="Phantom" />
              {loading ? 'Connecting...' : 'Phantom (Solana)'}
            </button>
          </div>

          {error && (
            <div className="error-message">
              {error}
            </div>
          )}
        </div>
      ) : (
        <div className="connected-section">
          <div className="wallet-info">
            <div className="address">
              <span className="label">Connected:</span>
              <span className="value">{formatAddress(address)}</span>
            </div>

            <div className="balance">
              <span className="label">Balance:</span>
              <span className="value">
                {balance} {CHAIN_CONFIGS[chain].nativeCurrency.symbol}
              </span>
            </div>

            <div className="network">
              <span className="label">Network:</span>
              <select
                value={chain}
                onChange={(e) => switchNetwork(e.target.value as SupportedChain)}
                className="network-select"
              >
                {Object.values(SupportedChain).map((c) => (
                  <option key={c} value={c}>
                    {CHAIN_CONFIGS[c].name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button onClick={disconnect} className="disconnect-btn">
            Disconnect
          </button>
        </div>
      )}

      <style jsx>{`
        .wallet-connect {
          padding: 20px;
          background: #f5f5f5;
          border-radius: 12px;
          max-width: 500px;
          margin: 0 auto;
        }

        .connect-section h3 {
          text-align: center;
          margin-bottom: 20px;
          color: #333;
        }

        .wallet-options {
          display: flex;
          gap: 15px;
          justify-content: center;
        }

        .wallet-btn {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px 24px;
          border: 2px solid #ddd;
          border-radius: 8px;
          background: white;
          cursor: pointer;
          transition: all 0.3s;
          font-size: 16px;
        }

        .wallet-btn:hover {
          border-color: #4CAF50;
          transform: translateY(-2px);
        }

        .wallet-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .wallet-btn img {
          width: 24px;
          height: 24px;
        }

        .error-message {
          color: #f44336;
          text-align: center;
          margin-top: 15px;
          padding: 10px;
          background: #ffebee;
          border-radius: 4px;
        }

        .connected-section {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }

        .wallet-info {
          background: white;
          padding: 15px;
          border-radius: 8px;
        }

        .wallet-info > div {
          display: flex;
          justify-content: space-between;
          margin-bottom: 10px;
        }

        .wallet-info .label {
          color: #666;
          font-weight: 500;
        }

        .wallet-info .value {
          color: #333;
          font-family: monospace;
        }

        .network-select {
          padding: 5px 10px;
          border: 1px solid #ddd;
          border-radius: 4px;
          background: white;
          cursor: pointer;
        }

        .disconnect-btn {
          padding: 10px 20px;
          background: #f44336;
          color: white;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 14px;
          transition: background 0.3s;
        }

        .disconnect-btn:hover {
          background: #d32f2f;
        }
      `}</style>
    </div>
  );
};