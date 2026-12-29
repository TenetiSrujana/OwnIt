import { create } from 'zustand'

const authStore = create((set) => ({
  user: JSON.parse(localStorage.getItem('wv_user') || 'null'),
  token: localStorage.getItem('wv_token') || null,

  setAuth: (user, token) => {
    localStorage.setItem('wv_user', JSON.stringify(user))
    localStorage.setItem('wv_token', token)
    set({ user, token })
  },

  logout: () => {
    localStorage.removeItem('wv_user')
    localStorage.removeItem('wv_token')
    set({ user: null, token: null })
  },
}))

export default authStore
