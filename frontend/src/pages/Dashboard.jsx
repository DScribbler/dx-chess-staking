import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuthStore, useWalletStore, useMatchStore } from '../store'

function Dashboard() {
  const { user, fetchProfile } = useAuthStore()
  const { balance, lockedBalance, fetchBalance } = useWalletStore()
  const { matches, fetchMatches, isLoading } = useMatchStore()
  const [stats, setStats] = useState(null)

  useEffect(() => {
    fetchProfile()
    fetchBalance()
    fetchMatches()
  }, [])

  const activeMatches = matches?.filter(m => ['open', 'pending_game'].includes(m.status)) || []
  const recentMatches = matches?.slice(0, 5) || []

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Welcome back, {user?.username}!
          </h1>
          <p className="text-gray-500">Ready to play some chess?</p>
        </div>
        <Link to="/matches" className="btn-primary">
          Create Match
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid md:grid-cols-4 gap-6">
        <div className="stat-card">
          <div className="stat-value">₦{balance.toLocaleString()}</div>
          <div className="stat-label">Available Balance</div>
        </div>
        
        <div className="stat-card">
          <div className="stat-value">₦{lockedBalance.toLocaleString()}</div>
          <div className="stat-label">Locked in Matches</div>
        </div>
        
        <div className="stat-card">
          <div className="stat-value">{activeMatches.length}</div>
          <div className="stat-label">Active Matches</div>
        </div>
        
        <div className="stat-card">
          <div className="stat-value">{user?.matches_won || 0}</div>
          <div className="stat-label">Matches Won</div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid md:grid-cols-3 gap-6">
        <Link to="/wallet" className="card p-6 hover:shadow-md transition-shadow">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-green-100 text-green-600 rounded-lg flex items-center justify-center text-2xl">
              💰
            </div>
            <div>
              <h3 className="font-semibold">Fund Wallet</h3>
              <p className="text-sm text-gray-500">Add funds to your account</p>
            </div>
          </div>
        </Link>
        
        <Link to="/matches" className="card p-6 hover:shadow-md transition-shadow">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-primary-100 text-primary-600 rounded-lg flex items-center justify-center text-2xl">
              🎯
            </div>
            <div>
              <h3 className="font-semibold">Browse Matches</h3>
              <p className="text-sm text-gray-500">Find opponents to play</p>
            </div>
          </div>
        </Link>
        
        <Link to="/profile" className="card p-6 hover:shadow-md transition-shadow">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-purple-100 text-purple-600 rounded-lg flex items-center justify-center text-2xl">
              ♞
            </div>
            <div>
              <h3 className="font-semibold">Verify Lichess</h3>
              <p className="text-sm text-gray-500">Link your Lichess account</p>
            </div>
          </div>
        </Link>
      </div>

      {/* Active Matches */}
      <div className="card">
        <div className="card-header flex justify-between items-center">
          <h2 className="font-semibold">Active Matches</h2>
          <Link to="/matches" className="text-sm text-primary-600 hover:underline">
            View all
          </Link>
        </div>
        <div className="card-body">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="spinner"></div>
            </div>
          ) : activeMatches.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No active matches</p>
              <Link to="/matches" className="text-primary-600 hover:underline mt-2 inline-block">
                Create your first match
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {activeMatches.map(match => (
                <Link 
                  key={match.code}
                  to={`/matches/${match.code}`}
                  className="match-card block"
                >
                  <div className="match-header">
                    <span className="text-sm text-gray-500">vs {match.opponent}</span>
                    <span className={`badge ${match.status === 'pending_game' ? 'badge-warning' : 'badge-info'}`}>
                      {match.status === 'pending_game' ? 'Waiting for game' : 'Open'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="match-stake">₦{match.stake_amount.toLocaleString()}</span>
                    <span className="text-sm text-gray-500">{match.time_control}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card">
        <div className="card-header">
          <h2 className="font-semibold">Recent Matches</h2>
        </div>
        <div className="card-body">
          {recentMatches.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No matches yet
            </div>
          ) : (
            <div className="space-y-4">
              {recentMatches.map(match => (
                <div key={match.code} className="flex justify-between items-center py-3 border-b border-gray-100 last:border-0">
                  <div>
                    <div className="font-medium">vs {match.opponent}</div>
                    <div className="text-sm text-gray-500">{match.time_control} • {match.created_at}</div>
                  </div>
                  <div className="text-right">
                    {match.winner ? (
                      <span className="badge-success">Won ₦{match.payout?.toLocaleString()}</span>
                    ) : match.status === 'completed' ? (
                      <span className="badge-danger">Lost</span>
                    ) : (
                      <span className="badge-warning">{match.status}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Dashboard
