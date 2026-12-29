import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Shield, LayoutDashboard, PlusCircle, BarChart3, Bell, LogOut, Menu, X, Search } from 'lucide-react'
import { useState } from 'react'
import authStore from '../store/authStore'

const links = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/add-product', label: 'Add Product', icon: PlusCircle },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/reminders', label: 'Alerts', icon: Bell },
]

export default function Navbar() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = authStore()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [showSearch, setShowSearch] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleSearch = (e) => {
    e.preventDefault()
    if (search.trim()) {
      navigate(`/dashboard?q=${encodeURIComponent(search.trim())}`)
      setSearch('')
      setShowSearch(false)
    }
  }

  return (
    <motion.nav
      initial={{ y: -80 }}
      animate={{ y: 0 }}
      className="sticky top-0 z-50 glass border-b border-white/[0.1]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">
          <Link to="/dashboard" className="flex items-center gap-2 group">
            <div className="relative">
              <Shield className="w-8 h-8 text-neon-blue group-hover:text-neon-cyan transition-colors" />
              <div className="absolute inset-0 bg-neon-blue/20 rounded-full blur-lg group-hover:bg-neon-cyan/30 transition-colors" />
            </div>
            <span className="text-xl font-bold gradient-text">OwnIt</span>
          </Link>

          <div className="hidden md:flex items-center gap-1">
            {links.map((l) => {
              const active = location.pathname === l.to
              const Icon = l.icon
              return (
                <Link
                  key={l.to}
                  to={l.to}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    active
                      ? 'bg-neon-blue/15 text-neon-blue'
                      : 'text-zinc-300 hover:text-zinc-100 hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {l.label}
                </Link>
              )
            })}
          </div>

          <div className="hidden md:flex items-center gap-3">
            {showSearch ? (
              <form onSubmit={handleSearch} className="relative">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search products..."
                  autoFocus
                  onBlur={() => !search && setShowSearch(false)}
                  className="w-48 pl-9 pr-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white text-sm placeholder-zinc-500 focus:border-neon-blue/40 focus:outline-none transition-all"
                />
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              </form>
            ) : (
              <button onClick={() => setShowSearch(true)} className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-all">
                <Search className="w-4 h-4" />
              </button>
            )}
            <div className="text-sm text-zinc-300">{user?.name}</div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-zinc-300 hover:text-red-400 hover:bg-red-500/10 transition-all"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          <button className="md:hidden text-zinc-300" onClick={() => setOpen(!open)}>
            {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {open && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="md:hidden border-t border-white/[0.1] glass"
        >
          <div className="px-4 py-3 space-y-1">
            {links.map((l) => {
              const Icon = l.icon
              return (
                <Link
                  key={l.to}
                  to={l.to}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg text-zinc-300 hover:bg-white/5"
                >
                  <Icon className="w-5 h-5" />
                  {l.label}
                </Link>
              )
            })}
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-red-400 hover:bg-red-500/10 w-full"
            >
              <LogOut className="w-5 h-5" />
              Logout
            </button>
          </div>
        </motion.div>
      )}
    </motion.nav>
  )
}
