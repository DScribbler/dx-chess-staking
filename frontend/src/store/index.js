import { create } from 'zustand'
import axios from 'axios'

const API_URL = '/api'

// Create axios instance
const api = axios.create({
  baseURL: API_URL,
})

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('dx_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Auth store
export const useAuthStore = create((set, get) => ({
  user: null,
  token: localStorage.getItem('dx_token'),
  isAuthenticated: !!localStorage.getItem('dx_token'),
  isLoading: false,
  error: null,

  login: async (email, password) => {
    set({ isLoading: true, error: null })
    try {
      const response = await api.post('/auth/login', { email, password })
      const { user, token } = response.data
      localStorage.setItem('dx_token', token)
      set({ user, token, isAuthenticated: true, isLoading: false })
      return { success: true }
    } catch (error) {
      const message = error.response?.data?.error || 'Login failed'
      set({ error: message, isLoading: false })
      return { success: false, error: message }
    }
  },

  register: async (username, email, password) => {
    set({ isLoading: true, error: null })
    try {
      const response = await api.post('/auth/register', { username, email, password })
      const { user, token } = response.data
      localStorage.setItem('dx_token', token)
      set({ user, token, isAuthenticated: true, isLoading: false })
      return { success: true }
    } catch (error) {
      const message = error.response?.data?.error || 'Registration failed'
      set({ error: message, isLoading: false })
      return { success: false, error: message }
    }
  },

  fetchProfile: async () => {
    if (!get().token) return
    set({ isLoading: true })
    try {
      const response = await api.get('/auth/profile')
      set({ user: response.data.user, isLoading: false })
    } catch (error) {
      set({ isLoading: false })
      if (error.response?.status === 401) {
        get().logout()
      }
    }
  },

  logout: () => {
    localStorage.removeItem('dx_token')
    set({ user: null, token: null, isAuthenticated: false })
  },

  clearError: () => set({ error: null })
}))

// Wallet store
export const useWalletStore = create((set, get) => ({
  balance: 0,
  lockedBalance: 0,
  transactions: [],
  isLoading: false,

  fetchBalance: async () => {
    set({ isLoading: true })
    try {
      const response = await api.get('/wallet/balance')
      const { wallet, transactions } = response.data
      set({ 
        balance: wallet.available_balance, 
        lockedBalance: wallet.locked_balance,
        transactions,
        isLoading: false 
      })
    } catch (error) {
      set({ isLoading: false })
    }
  },

  fundWallet: async (amount) => {
    try {
      const response = await api.post('/wallet/fund', { amount })
      return response.data
    } catch (error) {
      return { error: error.response?.data?.error || 'Funding failed' }
    }
  },

  withdraw: async (amount) => {
    try {
      const response = await api.post('/wallet/withdraw', { amount })
      return response.data
    } catch (error) {
      return { error: error.response?.data?.error || 'Withdrawal failed' }
    }
  }
}))

// Match store
export const useMatchStore = create((set, get) => ({
  matches: [],
  openChallenges: [],
  currentMatch: null,
  isLoading: false,

  fetchMatches: async (status = 'all') => {
    set({ isLoading: true })
    try {
      const response = await api.get(`/matches/my?status=${status}`)
      set({ matches: response.data.matches, isLoading: false })
    } catch (error) {
      set({ isLoading: false })
    }
  },

  fetchOpenChallenges: async (filters = {}) => {
    set({ isLoading: true })
    try {
      const params = new URLSearchParams(filters).toString()
      const response = await api.get(`/matches/open?${params}`)
      set({ openChallenges: response.data.challenges, isLoading: false })
    } catch (error) {
      set({ isLoading: false })
    }
  },

  createMatch: async (stakeAmount, timeControl, gameType) => {
    try {
      const response = await api.post('/matches/create', {
        stake_amount: stakeAmount,
        time_control: timeControl,
        game_type: gameType
      })
      return { success: true, match: response.data.match }
    } catch (error) {
      return { success: false, error: error.response?.data?.error || 'Failed to create match' }
    }
  },

  acceptMatch: async (matchCode) => {
    try {
      const response = await api.post(`/matches/accept/${matchCode}`)
      return { success: true, match: response.data.match }
    } catch (error) {
      return { success: false, error: error.response?.data?.error || 'Failed to accept match' }
    }
  },

  getMatchDetails: async (matchCode) => {
    try {
      const response = await api.get(`/matches/${matchCode}`)
      set({ currentMatch: response.data.match })
      return response.data.match
    } catch (error) {
      return { error: error.response?.data?.error || 'Failed to get match details' }
    }
  },

  verifyGame: async (matchCode, gameUrl) => {
    try {
      const response = await api.post(`/games/verify/${matchCode}`, { lichess_game_url: gameUrl })
      return { success: true, result: response.data }
    } catch (error) {
      return { success: false, error: error.response?.data?.error || 'Failed to verify game' }
    }
  }
}))

// Lichess store
export const useLichessStore = create((set) => ({
  isVerifying: false,
  lichessProfile: null,

  verifyAccount: async (lichessUsername) => {
    set({ isVerifying: true })
    try {
      const response = await api.post('/lichess/verify', { lichess_username: lichessUsername })
      set({ isVerifying: false, lichessProfile: response.data.lichess_profile })
      return { success: true }
    } catch (error) {
      set({ isVerifying: false })
      return { success: false, error: error.response?.data?.error || 'Verification failed' }
    }
  },

  fetchLichessProfile: async (username) => {
    try {
      const response = await api.get(`/lichess/profile/${username}`)
      return response.data.profile
    } catch (error) {
      return { error: error.response?.data?.error || 'Failed to fetch profile' }
    }
  }
}))

export default api
