import { Link } from 'react-router-dom'
import { useAuthStore } from '../store'

function Home() {
  const { isAuthenticated } = useAuthStore()

  return (
    <div className="space-y-16">
      {/* Hero Section */}
      <section className="text-center space-y-6 py-12">
        <h1 className="text-4xl md:text-6xl font-bold text-gray-900">
          Play Chess. <span className="text-primary-600">Stake Money.</span>
        </h1>
        <p className="text-xl text-gray-600 max-w-2xl mx-auto">
          The premier peer-to-peer chess staking platform. Challenge opponents, stake ₦500+, 
          and win real money on Lichess.
        </p>
        <div className="flex justify-center space-x-4">
          {isAuthenticated ? (
            <Link to="/dashboard" className="btn-primary text-lg px-8 py-3">
              Go to Dashboard
            </Link>
          ) : (
            <>
              <Link to="/register" className="btn-primary text-lg px-8 py-3">
                Get Started
              </Link>
              <Link to="/login" className="btn-secondary text-lg px-8 py-3">
                Login
              </Link>
            </>
          )}
        </div>
      </section>

      {/* Features */}
      <section className="grid md:grid-cols-3 gap-8">
        <div className="card p-6 text-center">
          <div className="text-4xl mb-4">💰</div>
          <h3 className="text-xl font-semibold mb-2">Real Money Stakes</h3>
          <p className="text-gray-600">
            Stake as little as ₦500 and play competitive chess for real money. 
            Winner takes the pot minus a small platform fee.
          </p>
        </div>
        
        <div className="card p-6 text-center">
          <div className="text-4xl mb-4">🎯</div>
          <h3 className="text-xl font-semibold mb-2">Lichess Powered</h3>
          <p className="text-gray-600">
            All games are played on Lichess with their proven fair-play system. 
            We verify results automatically.
          </p>
        </div>
        
        <div className="card p-6 text-center">
          <div className="text-4xl mb-4">🔒</div>
          <h3 className="text-xl font-semibold mb-2">Secure Escrow</h3>
          <p className="text-gray-600">
            Stakes are locked in our secure escrow system. 
            Winners are paid instantly after game verification.
          </p>
        </div>
      </section>

      {/* How it Works */}
      <section className="card p-8">
        <h2 className="text-2xl font-bold text-center mb-8">How It Works</h2>
        <div className="grid md:grid-cols-4 gap-6">
          <div className="text-center">
            <div className="w-12 h-12 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">
              1
            </div>
            <h4 className="font-semibold mb-2">Create Challenge</h4>
            <p className="text-sm text-gray-600">Set your stake amount and choose time control</p>
          </div>
          <div className="text-center">
            <div className="w-12 h-12 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">
              2
            </div>
            <h4 className="font-semibold mb-2">Find Opponent</h4>
            <p className="text-sm text-gray-600">Opponent accepts and stakes are locked</p>
          </div>
          <div className="text-center">
            <div className="w-12 h-12 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">
              3
            </div>
            <h4 className="font-semibold mb-2">Play on Lichess</h4>
            <p className="text-sm text-gray-600">Play your agreed game on Lichess.org</p>
          </div>
          <div className="text-center">
            <div className="w-12 h-12 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">
              4
            </div>
            <h4 className="font-semibold mb-2">Get Paid</h4>
            <p className="text-sm text-gray-600">Winner receives pot minus 1.5% fee</p>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="bg-primary-600 rounded-2xl p-8 text-white text-center">
        <h2 className="text-2xl font-bold mb-6">Platform Stats</h2>
        <div className="grid md:grid-cols-4 gap-8">
          <div>
            <div className="text-4xl font-bold mb-2">₦500</div>
            <div className="text-primary-100">Min Stake</div>
          </div>
          <div>
            <div className="text-4xl font-bold mb-2">1.5%</div>
            <div className="text-primary-100">Platform Fee</div>
          </div>
          <div>
            <div className="text-4xl font-bold mb-2">3</div>
            <div className="text-primary-100">Time Controls</div>
          </div>
          <div>
            <div className="text-4xl font-bold mb-2">24/7</div>
            <div className="text-primary-100">Auto Payouts</div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="text-center">
        <h2 className="text-2xl font-bold mb-4">Ready to Play?</h2>
        <p className="text-gray-600 mb-6">
          Join thousands of chess players stacking wins on DX
        </p>
        <Link to="/register" className="btn-primary text-lg px-8 py-3">
          Create Free Account
        </Link>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-200 pt-8">
        <div className="flex flex-col md:flex-row justify-between items-center text-gray-500 text-sm">
          <div>© 2024 DX Chess Staking. All rights reserved.</div>
          <div className="flex space-x-6 mt-4 md:mt-0">
            <a href="#" className="hover:text-primary-600">Terms</a>
            <a href="#" className="hover:text-primary-600">Privacy</a>
            <a href="#" className="hover:text-primary-600">Support</a>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Home
