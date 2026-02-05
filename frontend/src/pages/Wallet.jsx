import { useEffect, useState } from 'react'
import { useAuthStore, useWalletStore } from '../store'

function Wallet() {
  const { user } = useAuthStore()
  const { balance, lockedBalance, transactions, fetchBalance, fundWallet, withdraw, isLoading } = useWalletStore()
  const [activeTab, setActiveTab] = useState('fund')
  const [amount, setAmount] = useState('')
  const [result, setResult] = useState(null)

  useEffect(() => {
    fetchBalance()
  }, [])

  const handleFund = async () => {
    const res = await fundWallet(parseInt(amount))
    setResult(res)
  }

  const handleWithdraw = async () => {
    const res = await withdraw(parseInt(amount))
    setResult(res)
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Balance Card */}
      <div className="card bg-gradient-to-br from-primary-600 to-primary-700 text-white">
        <div className="card-body text-center">
          <div className="text-sm opacity-80">Available Balance</div>
          <div className="text-5xl font-bold my-4">₦{balance.toLocaleString()}</div>
          <div className="flex justify-center space-x-8 text-sm opacity-80">
            <div>
              <div>Locked</div>
              <div className="font-semibold">₦{lockedBalance.toLocaleString()}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="grid md:grid-cols-2 gap-4">
        <button
          onClick={() => setActiveTab('fund')}
          className={`card p-6 text-center ${activeTab === 'fund' ? 'ring-2 ring-primary-500' : ''}`}
        >
          <div className="text-3xl mb-2">💰</div>
          <div className="font-semibold">Fund Wallet</div>
        </button>
        
        <button
          onClick={() => setActiveTab('withdraw')}
          className={`card p-6 text-center ${activeTab === 'withdraw' ? 'ring-2 ring-primary-500' : ''}`}
        >
          <div className="text-3xl mb-2">💸</div>
          <div className="font-semibold">Withdraw</div>
        </button>
      </div>

      {/* Fund Form */}
      {activeTab === 'fund' && (
        <div className="card">
          <div className="card-body space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Amount (₦)</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input"
                min={100}
              />
            </div>
            <button onClick={handleFund} disabled={isLoading} className="btn-primary w-full">
              {isLoading ? 'Processing...' : 'Fund Wallet'}
            </button>
          </div>
        </div>
      )}

      {/* Withdraw Form */}
      {activeTab === 'withdraw' && (
        <div className="card">
          <div className="card-body space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Amount (₦)</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input"
                min={100}
                max={balance}
              />
            </div>
            <button onClick={handleWithdraw} disabled={isLoading} className="btn-primary w-full">
              {isLoading ? 'Processing...' : 'Withdraw'}
            </button>
          </div>
        </div>
      )}

      {/* Transaction History */}
      <div className="card">
        <div className="card-header">
          <h2 className="font-semibold">Transaction History</h2>
        </div>
        <div className="card-body">
          {transactions.length === 0 ? (
            <div className="text-center py-8 text-gray-500">No transactions yet</div>
          ) : (
            transactions.map(tx => (
              <div key={tx.id} className="flex justify-between py-3 border-b">
                <div>
                  <div className="font-medium">{tx.description}</div>
                  <div className="text-sm text-gray-500">{tx.created_at}</div>
                </div>
                <div className={`font-semibold ${tx.amount > 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {tx.amount > 0 ? '+' : ''}₦{Math.abs(tx.amount).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

export default Wallet
