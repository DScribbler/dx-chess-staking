import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuthStore, useMatchStore } from '../store'

function Matches() {
  const { user } = useAuthStore()
  const { openChallenges, fetchOpenChallenges, createMatch, acceptMatch, isLoading } = useMatchStore()
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [activeTab, setActiveTab] = useState('open')
  const [filters, setFilters] = useState({})
  const [newMatch, setNewMatch] = useState({
    stakeAmount: 500,
    timeControl: 'blitz',
    gameType: 'rated'
  })

  useEffect(() => {
    fetchOpenChallenges(filters)
  }, [filters])

  const handleCreateMatch = async () => {
    const result = await createMatch(newMatch.stakeAmount, newMatch.timeControl, newMatch.gameType)
    if (result.success) {
      setShowCreateModal(false)
      window.location.href = `/matches/${result.match.code}`
    }
  }

  const handleAcceptMatch = async (matchCode) => {
    const result = await acceptMatch(matchCode)
    if (result.success) {
      window.location.href = `/matches/${result.match.code}`
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Matches</h1>
        <button 
          onClick={() => setShowCreateModal(true)}
          className="btn-primary"
        >
          Create Match
        </button>
      </div>

      {/* Tabs */}
      <div className="flex space-x-4 border-b border-gray-200">
        <button
          onClick={() => setActiveTab('open')}
          className={`pb-3 px-1 ${activeTab === 'open' ? 'border-b-2 border-primary-600 text-primary-600' : 'text-gray-500'}`}
        >
          Open Challenges ({openChallenges.length})
        </button>
        <button
          onClick={() => setActiveTab('my')}
          className={`pb-3 px-1 ${activeTab === 'my' ? 'border-b-2 border-primary-600 text-primary-600' : 'text-gray-500'}`}
        >
          My Matches
        </button>
      </div>

      {/* Filters */}
      <div className="flex space-x-4">
        <select
          value={filters.time_control || ''}
          onChange={(e) => setFilters({ ...filters, time_control: e.target.value || undefined })}
          className="input w-auto"
        >
          <option value="">All Time Controls</option>
          <option value="blitz">Blitz</option>
          <option value="rapid">Rapid</option>
          <option value="classical">Classical</option>
        </select>
      </div>

      {/* Open Challenges */}
      {activeTab === 'open' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {openChallenges.map(challenge => (
            <div key={challenge.id} className="card p-4">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <div className="font-semibold">{challenge.username}</div>
                  <div className="text-sm text-gray-500">Lichess: {challenge.lichess_username}</div>
                </div>
                <span className="badge-info">{challenge.time_control}</span>
              </div>
              
              <div className="text-2xl font-bold text-primary-600 mb-2">
                ₦{challenge.stake_amount.toLocaleString()}
              </div>
              
              <div className="flex justify-between items-center text-sm text-gray-500 mb-4">
                <span>{challenge.game_type}</span>
                <span>W: {challenge.matches_won} / L: {challenge.matches_lost}</span>
              </div>
              
              <button
                onClick={() => handleAcceptMatch(challenge.match_code)}
                disabled={!user?.lichess_verified}
                className="btn-primary w-full"
              >
                {!user?.lichess_verified ? 'Verify Lichess First' : 'Accept Match'}
              </button>
            </div>
          ))}
          
          {openChallenges.length === 0 && !isLoading && (
            <div className="col-span-full text-center py-12 text-gray-500">
              No open challenges available
            </div>
          )}
        </div>
      )}

      {/* Create Match Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4">
            <h2 className="text-xl font-bold mb-4">Create New Match</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Stake Amount (₦)
                </label>
                <input
                  type="number"
                  value={newMatch.stakeAmount}
                  onChange={(e) => setNewMatch({ ...newMatch, stakeAmount: parseInt(e.target.value) })}
                  className="input"
                  min={500}
                  step={100}
                />
                <p className="text-xs text-gray-500 mt-1">Minimum: ₦500</p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Time Control
                </label>
                <select
                  value={newMatch.timeControl}
                  onChange={(e) => setNewMatch({ ...newMatch, timeControl: e.target.value })}
                  className="input"
                >
                  <option value="blitz">Blitz (3-10 min)</option>
                  <option value="rapid">Rapid (10-60 min)</option>
                  <option value="classical">Classical (60+ min)</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Game Type
                </label>
                <select
                  value={newMatch.gameType}
                  onChange={(e) => setNewMatch({ ...newMatch, gameType: e.target.value })}
                  className="input"
                >
                  <option value="rated">Rated</option>
                  <option value="casual">Casual</option>
                </select>
              </div>
              
              {/* Fee Breakdown */}
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex justify-between text-sm mb-2">
                  <span>Your stake:</span>
                  <span>₦{newMatch.stakeAmount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm mb-2">
                  <span>Opponent stake:</span>
                  <span>₦{newMatch.stakeAmount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm mb-2 font-semibold">
                  <span>Total pot:</span>
                  <span>₦{(newMatch.stakeAmount * 2).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm text-gray-500">
                  <span>Platform fee (1.5%):</span>
                  <span>₦{Math.round(newMatch.stakeAmount * 2 * 0.015).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-green-600 mt-2">
                  <span>Winner receives:</span>
                  <span>₦{(newMatch.stakeAmount * 2 - Math.round(newMatch.stakeAmount * 2 * 0.015)).toLocaleString()}</span>
                </div>
              </div>
            </div>
            
            <div className="flex space-x-4 mt-6">
              <button
                onClick={() => setShowCreateModal(false)}
                className="btn-secondary flex-1"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateMatch}
                disabled={isLoading || newMatch.stakeAmount < 500}
                className="btn-primary flex-1"
              >
                {isLoading ? 'Creating...' : 'Create Match'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Matches
