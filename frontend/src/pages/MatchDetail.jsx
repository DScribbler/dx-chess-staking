import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useAuthStore, useMatchStore, useLichessStore } from '../store'

function MatchDetail() {
  const { matchCode } = useParams()
  const { user } = useAuthStore()
  const { currentMatch, getMatchDetails, verifyGame } = useMatchStore()
  const { verifyAccount, isVerifying } = useLichessStore()
  const [gameUrl, setGameUrl] = useState('')
  const [lichessUsername, setLichessUsername] = useState('')
  const [verifying, setVerifying] = useState(false)

  useEffect(() => {
    getMatchDetails(matchCode)
  }, [matchCode])

  const handleVerifyLichess = async () => {
    await verifyAccount(lichessUsername)
  }

  const handleVerifyGame = async () => {
    if (!gameUrl) return
    setVerifying(true)
    await verifyGame(matchCode, gameUrl)
    setVerifying(false)
  }

  if (!currentMatch) {
    return (
      <div className="flex justify-center py-12">
        <div className="spinner"></div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Match Header */}
      <div className="card">
        <div className="card-body text-center">
          <div className="text-sm text-gray-500 mb-2">Match Code: {currentMatch.code}</div>
          <h1 className="text-3xl font-bold text-primary-600 mb-4">
            ₦{currentMatch.stake_amount.toLocaleString()}
          </h1>
          
          <div className="flex justify-center items-center space-x-4 text-lg">
            <div className="text-center">
              <div className="font-semibold">{currentMatch.player1.username}</div>
              <div className="text-sm text-gray-500">{currentMatch.player1.lichess_username}</div>
            </div>
            <span className="text-gray-400">vs</span>
            <div className="text-center">
              <div className="font-semibold">{currentMatch.player2?.username || 'Waiting...'}</div>
              <div className="text-sm text-gray-500">{currentMatch.player2?.lichess_username || 'Opponent not joined'}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Game Verification */}
      {currentMatch.status === 'pending_game' && currentMatch.player2 && (
        <div className="card">
          <div className="card-header">
            <h2 className="font-semibold">Verify Game Result</h2>
          </div>
          <div className="card-body space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Lichess Game URL
              </label>
              <input
                type="url"
                value={gameUrl}
                onChange={(e) => setGameUrl(e.target.value)}
                className="input"
                placeholder="https://lichess.org/game/..."
              />
            </div>
            
            <button
              onClick={handleVerifyGame}
              disabled={verifying || !gameUrl}
              className="btn-primary w-full"
            >
              {verifying ? 'Verifying...' : 'Verify Game Result'}
            </button>
          </div>
        </div>
      )}

      <div className="text-center">
        <Link to="/matches" className="text-primary-600 hover:underline">
          ← Back to Matches
        </Link>
      </div>
    </div>
  )
}

export default MatchDetail
