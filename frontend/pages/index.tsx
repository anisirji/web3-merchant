import { useState, useEffect } from 'react';
import axios from 'axios';

export default function Home() {
  const [tokens, setTokens] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchCatalog();
  }, []);

  const fetchCatalog = async () => {
    try {
      const response = await axios.get(
        `${process.env.NEXT_PUBLIC_API_URL}/catalog`,
        {
          headers: {
            'X-API-Key': 'mk_test_1234567890abcdef'
          }
        }
      );
      setTokens(response.data.tokens || []);
    } catch (err) {
      setError('Failed to load tokens');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-4xl font-bold mb-8">Crypto Merchant MVP</h1>

        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <h2 className="text-2xl font-semibold mb-4">AP2-Compliant Trading Platform</h2>
          <p className="text-gray-600 mb-4">
            Trade cryptocurrencies with AP2 mandate compliance for TermiX integration.
          </p>

          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="border rounded p-4">
              <h3 className="font-semibold">✅ Two-Step Payment</h3>
              <p className="text-sm text-gray-600">Prepare → Sign → Execute</p>
            </div>
            <div className="border rounded p-4">
              <h3 className="font-semibold">✅ AP2 Mandates</h3>
              <p className="text-sm text-gray-600">Intent, Cart, Payment</p>
            </div>
            <div className="border rounded p-4">
              <h3 className="font-semibold">✅ Secure API</h3>
              <p className="text-sm text-gray-600">API Key Authentication</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Available Tokens</h2>

          {loading && <p>Loading tokens...</p>}
          {error && <p className="text-red-500">{error}</p>}

          {!loading && !error && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {tokens.map((token) => (
                <div key={token.symbol} className="border rounded p-4">
                  <h3 className="font-bold">{token.symbol}</h3>
                  <p className="text-sm text-gray-600">{token.name}</p>
                  <p className="text-xs text-gray-500 mt-2">
                    Min: {token.minTrade} | Max: {token.maxTrade}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-8 bg-blue-50 rounded-lg p-6">
          <h3 className="font-semibold mb-2">API Documentation</h3>
          <p className="text-sm text-gray-600 mb-4">
            Full OpenAPI documentation available at:
          </p>
          <a
            href="http://localhost:3000/api-docs"
            target="_blank"
            className="text-blue-600 hover:text-blue-800 underline"
          >
            http://localhost:3000/api-docs
          </a>
        </div>

        <div className="mt-8 text-center text-sm text-gray-500">
          <p>Test API Key: mk_test_1234567890abcdef</p>
          <p>Backend: http://localhost:3000</p>
        </div>
      </div>
    </div>
  );
}