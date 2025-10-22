import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import axios from 'axios';
import { SupportedChain, CHAIN_CONFIGS } from '../config/chains.config';

interface PaymentCheckoutProps {
  walletAddress: string;
  chain: SupportedChain;
  onSuccess: (txHash: string) => void;
  onError: (error: string) => void;
}

interface PriceQuote {
  chainId: string;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  amountOut: number;
  price: number;
  slippageBps: number;
  exchangeFee: number;
  validUntil: string;
}

interface PaymentMandate {
  id: string;
  sessionId: string;
  chain: string;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  amountOut: number;
  walletAddress: string;
  expectedSlippage: number;
  exchangeFees: {
    trading: number;
    network: number;
    total: number;
  };
  validUntil: string;
  hash: string;
}

export const PaymentCheckout: React.FC<PaymentCheckoutProps> = ({
  walletAddress,
  chain,
  onSuccess,
  onError
}) => {
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'input' | 'quote' | 'confirm' | 'processing' | 'complete'>('input');
  const [tokenIn, setTokenIn] = useState<string>('ETH');
  const [tokenOut, setTokenOut] = useState<string>('USDC');
  const [amount, setAmount] = useState<string>('');
  const [quote, setQuote] = useState<PriceQuote | null>(null);
  const [mandate, setMandate] = useState<PaymentMandate | null>(null);
  const [sessionId, setSessionId] = useState<string>('');
  const [txHash, setTxHash] = useState<string>('');
  const [status, setStatus] = useState<string>('');

  const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000';
  const API_KEY = process.env.REACT_APP_API_KEY || 'mk_test_1234567890abcdef';

  // Get supported tokens for the selected chain
  const getSupportedTokens = (): string[] => {
    const config = CHAIN_CONFIGS[chain];
    return [config.nativeCurrency.symbol, ...config.supportedTokens];
  };

  // Fetch price quote
  const fetchQuote = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      onError('Please enter a valid amount');
      return;
    }

    setLoading(true);
    setStep('quote');

    try {
      const response = await axios.post(
        `${API_URL}/api/checkout/quote`,
        {
          chain,
          tokenIn,
          tokenOut,
          amount: parseFloat(amount),
          walletAddress
        },
        {
          headers: {
            'X-API-Key': API_KEY,
            'Content-Type': 'application/json'
          }
        }
      );

      setQuote(response.data.quote);
      setMandate(response.data.mandate);
      setSessionId(response.data.sessionId);
    } catch (error: any) {
      onError(error.response?.data?.message || 'Failed to fetch quote');
      setStep('input');
    } finally {
      setLoading(false);
    }
  };

  // Create checkout session
  const createCheckout = async () => {
    if (!quote || !mandate) return;

    setLoading(true);
    setStep('confirm');

    try {
      const response = await axios.post(
        `${API_URL}/api/checkout/prepare/${sessionId}`,
        {},
        {
          headers: {
            'X-API-Key': API_KEY
          }
        }
      );

      const { signatureRequest, networkConfig } = response.data;

      // Sign the transaction
      await signTransaction(signatureRequest);
    } catch (error: any) {
      onError(error.response?.data?.message || 'Failed to create checkout');
      setStep('quote');
    } finally {
      setLoading(false);
    }
  };

  // Sign transaction with MetaMask
  const signTransaction = async (signatureRequest: any) => {
    if (!mandate) return;

    try {
      const { ethereum } = window as any;

      if (!ethereum) {
        throw new Error('MetaMask not found');
      }

      setStep('processing');
      setStatus('Waiting for signature...');

      let signature: string;

      if (CHAIN_CONFIGS[chain].isEVM) {
        // EIP-712 signing for EVM chains
        const signer = await new ethers.BrowserProvider(ethereum).getSigner();

        signature = await signer.signTypedData(
          signatureRequest.domain,
          signatureRequest.types,
          signatureRequest.value
        );
      } else if (chain === SupportedChain.SOLANA) {
        // Solana signing with Phantom
        const { solana } = window as any;
        const encodedMessage = new TextEncoder().encode(signatureRequest.message);
        const signedMessage = await solana.signMessage(encodedMessage, 'utf8');
        signature = signedMessage.signature.toString('hex');
      } else {
        throw new Error('Unsupported chain for signing');
      }

      // Confirm payment with signature
      await confirmPayment(signature);
    } catch (error: any) {
      onError(error.message || 'Failed to sign transaction');
      setStep('confirm');
    }
  };

  // Confirm payment
  const confirmPayment = async (signature: string) => {
    setStatus('Confirming payment...');

    try {
      const response = await axios.post(
        `${API_URL}/api/checkout/confirm/${sessionId}`,
        { signature },
        {
          headers: {
            'X-API-Key': API_KEY,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.data.success) {
        setStatus('Broadcasting transaction...');

        // Send the actual transaction
        await sendTransaction();
      }
    } catch (error: any) {
      onError(error.response?.data?.message || 'Failed to confirm payment');
      setStep('confirm');
    }
  };

  // Send the actual blockchain transaction
  const sendTransaction = async () => {
    if (!mandate || !quote) return;

    try {
      const { ethereum } = window as any;

      if (CHAIN_CONFIGS[chain].isEVM) {
        const provider = new ethers.BrowserProvider(ethereum);
        const signer = await provider.getSigner();

        setStatus('Sending transaction...');

        // For native token transfers
        if (tokenIn === CHAIN_CONFIGS[chain].nativeCurrency.symbol) {
          const tx = await signer.sendTransaction({
            to: mandate.walletAddress, // This should be the merchant's receiving address
            value: ethers.parseEther(amount)
          });

          setTxHash(tx.hash);
          setStatus('Transaction sent! Waiting for confirmation...');

          // Wait for confirmation
          await tx.wait();

          // Notify backend of transaction
          await notifyTransaction(tx.hash);
        } else {
          // For ERC20 transfers, would need to interact with token contract
          // This is a simplified version
          throw new Error('ERC20 transfers not yet implemented in frontend');
        }
      } else if (chain === SupportedChain.SOLANA) {
        // Solana transaction
        // Would need Solana Web3.js implementation
        throw new Error('Solana transactions not yet implemented in frontend');
      }
    } catch (error: any) {
      onError(error.message || 'Failed to send transaction');
      setStep('confirm');
    }
  };

  // Notify backend of transaction
  const notifyTransaction = async (txHash: string) => {
    try {
      await axios.post(
        `${API_URL}/api/checkout/notify/${sessionId}`,
        { txHash },
        {
          headers: {
            'X-API-Key': API_KEY,
            'Content-Type': 'application/json'
          }
        }
      );

      setStep('complete');
      setStatus('Payment successful!');
      onSuccess(txHash);
    } catch (error: any) {
      console.error('Failed to notify backend:', error);
      // Transaction was sent, so still mark as complete
      setStep('complete');
      onSuccess(txHash);
    }
  };

  // Monitor transaction status
  const monitorTransaction = async () => {
    if (!sessionId) return;

    try {
      const response = await axios.get(
        `${API_URL}/api/checkout/status/${sessionId}`,
        {
          headers: {
            'X-API-Key': API_KEY
          }
        }
      );

      setStatus(response.data.status);

      if (response.data.status === 'COMPLETED') {
        setStep('complete');
        onSuccess(response.data.txHash);
      } else if (response.data.status === 'FAILED') {
        onError('Transaction failed');
        setStep('input');
      }
    } catch (error) {
      console.error('Failed to fetch status:', error);
    }
  };

  // Poll for transaction status
  useEffect(() => {
    if (step === 'processing' && sessionId) {
      const interval = setInterval(monitorTransaction, 5000);
      return () => clearInterval(interval);
    }
  }, [step, sessionId]);

  // Format number for display
  const formatNumber = (num: number, decimals: number = 4): string => {
    return num.toFixed(decimals);
  };

  return (
    <div className="payment-checkout">
      {step === 'input' && (
        <div className="input-section">
          <h3>Make Payment</h3>

          <div className="form-group">
            <label>From Token</label>
            <select
              value={tokenIn}
              onChange={(e) => setTokenIn(e.target.value)}
              className="token-select"
            >
              {getSupportedTokens().map((token) => (
                <option key={token} value={token}>{token}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>To Token</label>
            <select
              value={tokenOut}
              onChange={(e) => setTokenOut(e.target.value)}
              className="token-select"
            >
              <option value="USDC">USDC</option>
              <option value="USDT">USDT</option>
              <option value="DAI">DAI</option>
            </select>
          </div>

          <div className="form-group">
            <label>Amount</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.0"
              className="amount-input"
              step="0.001"
              min="0"
            />
          </div>

          <button
            onClick={fetchQuote}
            disabled={!amount || loading}
            className="primary-btn"
          >
            {loading ? 'Fetching Quote...' : 'Get Quote'}
          </button>
        </div>
      )}

      {step === 'quote' && quote && mandate && (
        <div className="quote-section">
          <h3>Review Quote</h3>

          <div className="quote-details">
            <div className="quote-row">
              <span>You Pay:</span>
              <strong>{formatNumber(quote.amountIn)} {quote.tokenIn}</strong>
            </div>

            <div className="quote-row">
              <span>You Receive:</span>
              <strong>{formatNumber(quote.amountOut)} {quote.tokenOut}</strong>
            </div>

            <div className="quote-row">
              <span>Exchange Rate:</span>
              <span>1 {quote.tokenIn} = {formatNumber(quote.price)} {quote.tokenOut}</span>
            </div>

            <div className="quote-row">
              <span>Slippage:</span>
              <span>{(quote.slippageBps / 100).toFixed(2)}%</span>
            </div>

            <div className="quote-row">
              <span>Network Fee:</span>
              <span>${formatNumber(mandate.exchangeFees.network)}</span>
            </div>

            <div className="quote-row">
              <span>Trading Fee:</span>
              <span>${formatNumber(mandate.exchangeFees.trading)}</span>
            </div>

            <div className="quote-row total">
              <span>Total Fees:</span>
              <strong>${formatNumber(mandate.exchangeFees.total)}</strong>
            </div>
          </div>

          <div className="quote-expiry">
            Quote expires in: {new Date(quote.validUntil).toLocaleTimeString()}
          </div>

          <div className="button-group">
            <button
              onClick={() => setStep('input')}
              className="secondary-btn"
            >
              Back
            </button>
            <button
              onClick={createCheckout}
              disabled={loading}
              className="primary-btn"
            >
              {loading ? 'Processing...' : 'Confirm & Pay'}
            </button>
          </div>
        </div>
      )}

      {(step === 'confirm' || step === 'processing') && (
        <div className="processing-section">
          <div className="spinner"></div>
          <h3>{status || 'Processing...'}</h3>
          {txHash && (
            <div className="tx-info">
              <p>Transaction Hash:</p>
              <a
                href={`${CHAIN_CONFIGS[chain].explorerUrl}/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="tx-link"
              >
                {txHash.substring(0, 10)}...{txHash.substring(txHash.length - 8)}
              </a>
            </div>
          )}
        </div>
      )}

      {step === 'complete' && (
        <div className="complete-section">
          <div className="success-icon">✅</div>
          <h3>Payment Successful!</h3>
          {txHash && (
            <div className="tx-info">
              <p>Transaction Hash:</p>
              <a
                href={`${CHAIN_CONFIGS[chain].explorerUrl}/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="tx-link"
              >
                {txHash}
              </a>
            </div>
          )}
          <button
            onClick={() => {
              setStep('input');
              setAmount('');
              setQuote(null);
              setMandate(null);
              setTxHash('');
            }}
            className="primary-btn"
          >
            Make Another Payment
          </button>
        </div>
      )}

      <style jsx>{`
        .payment-checkout {
          padding: 20px;
          background: white;
          border-radius: 12px;
          box-shadow: 0 2px 10px rgba(0,0,0,0.1);
          max-width: 500px;
          margin: 20px auto;
        }

        h3 {
          margin-bottom: 20px;
          color: #333;
          text-align: center;
        }

        .form-group {
          margin-bottom: 15px;
        }

        .form-group label {
          display: block;
          margin-bottom: 5px;
          color: #666;
          font-size: 14px;
        }

        .token-select,
        .amount-input {
          width: 100%;
          padding: 10px;
          border: 1px solid #ddd;
          border-radius: 6px;
          font-size: 16px;
        }

        .primary-btn,
        .secondary-btn {
          padding: 12px 24px;
          border-radius: 6px;
          font-size: 16px;
          cursor: pointer;
          transition: all 0.3s;
          width: 100%;
          margin-top: 10px;
        }

        .primary-btn {
          background: #4CAF50;
          color: white;
          border: none;
        }

        .primary-btn:hover:not(:disabled) {
          background: #45a049;
        }

        .primary-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .secondary-btn {
          background: white;
          color: #333;
          border: 1px solid #ddd;
        }

        .secondary-btn:hover {
          background: #f5f5f5;
        }

        .quote-details {
          background: #f9f9f9;
          padding: 15px;
          border-radius: 8px;
          margin: 20px 0;
        }

        .quote-row {
          display: flex;
          justify-content: space-between;
          margin-bottom: 10px;
          font-size: 14px;
        }

        .quote-row.total {
          padding-top: 10px;
          border-top: 1px solid #ddd;
          font-size: 16px;
        }

        .quote-expiry {
          text-align: center;
          color: #ff9800;
          font-size: 12px;
          margin-bottom: 20px;
        }

        .button-group {
          display: flex;
          gap: 10px;
        }

        .processing-section {
          text-align: center;
          padding: 40px 20px;
        }

        .spinner {
          border: 4px solid #f3f3f3;
          border-top: 4px solid #4CAF50;
          border-radius: 50%;
          width: 50px;
          height: 50px;
          animation: spin 1s linear infinite;
          margin: 0 auto 20px;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .tx-info {
          margin-top: 20px;
          padding: 15px;
          background: #f5f5f5;
          border-radius: 8px;
        }

        .tx-info p {
          margin: 0 0 10px;
          color: #666;
          font-size: 14px;
        }

        .tx-link {
          color: #4CAF50;
          text-decoration: none;
          word-break: break-all;
          font-family: monospace;
        }

        .tx-link:hover {
          text-decoration: underline;
        }

        .complete-section {
          text-align: center;
          padding: 20px;
        }

        .success-icon {
          font-size: 48px;
          margin-bottom: 20px;
        }
      `}</style>
    </div>
  );
};