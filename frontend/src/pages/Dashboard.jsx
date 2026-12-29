import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Shield, ShieldAlert, ShieldX, Package, PlusCircle,
  Search, Filter, TrendingUp, IndianRupee, FileText, AlertTriangle
} from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../services/api'
import authStore from '../store/authStore'
import ProductCard from '../components/ProductCard'
import ExpiringAlerts from '../components/ExpiringAlerts'
import { DashboardSkeleton } from '../components/Skeleton'

function AnimatedNumber({ value }) {
  const numVal = typeof value === 'string' ? parseInt(value.replace(/[^\d]/g, '')) : value
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    if (isNaN(numVal)) return
    let start = 0
    const duration = 800
    const step = (ts) => {
      if (!start) start = ts
      const progress = Math.min((ts - start) / duration, 1)
      setDisplay(Math.floor(progress * numVal))
      if (progress < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [numVal])
  if (typeof value === 'string' && value.includes('₹')) return `₹${(display / 1000).toFixed(0)}k`
  return display
}

function StatCard({ icon: Icon, label, value, color, delay, gradient }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="glass-card-interactive rounded-2xl p-5 relative overflow-hidden group cursor-default"
    >
      <div className={`absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-br ${gradient || 'from-orange-500/5 to-amber-500/5'}`} />
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm text-slate-300">{label}</span>
          <motion.div
            whileHover={{ rotate: 12 }}
            className={`w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center ${color}`}
          >
            <Icon className="w-5 h-5" />
          </motion.div>
        </div>
        <p className="text-3xl font-bold text-white"><AnimatedNumber value={value} /></p>
      </div>
    </motion.div>
  )
}

const filters = ['All', 'active', 'expiring', 'expired', 'unknown']
const categories = ['All', 'Electronics', 'Mobile', 'Laptop', 'Appliances', 'AC', 'Refrigerator', 'Washing Machine', 'TV', 'Kitchen']

export default function Dashboard() {
  const user = authStore((s) => s.user)
  const [searchParams] = useSearchParams()
  const [products, setProducts] = useState([])
  const [stats, setStats] = useState(null)
  const [search, setSearch] = useState(searchParams.get('q') || '')
  const [statusFilter, setStatusFilter] = useState('All')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const q = searchParams.get('q')
    if (q) setSearch(q)
  }, [searchParams])

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      const [prodRes, statRes] = await Promise.all([
        api.get('/products/'),
        api.get('/products/dashboard'),
      ])
      setProducts(prodRes.data)
      setStats(statRes.data)
    } catch (err) {
      toast.error('Failed to load data')
    } finally {
      setLoading(false)
    }
  }

  const filtered = products.filter((p) => {
    if (statusFilter !== 'All' && p.warranty_status !== statusFilter) return false
    if (categoryFilter !== 'All' && p.category !== categoryFilter) return false
    if (search) {
      const q = search.toLowerCase()
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.model.toLowerCase().includes(q)
      )
    }
    return true
  })

  if (loading) return <DashboardSkeleton />

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 relative z-10">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="mb-8"
      >
        <h1 className="text-3xl font-bold text-white mb-1">
          {user?.family_name || 'My'} OwnIt Vault
        </h1>
        <p className="text-slate-300">
          Welcome back, {user?.name}. {products.length} products protected.
        </p>
      </motion.div>

      {/* Expiring Alerts */}
      <ExpiringAlerts />

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
          <StatCard icon={Package} label="Total Products" value={stats.total_products} color="text-neon-blue" delay={0} gradient="from-orange-500/5 to-amber-500/5" />
          <StatCard icon={Shield} label="Active" value={stats.active_warranties} color="text-neon-green" delay={0.05} gradient="from-green-500/5 to-emerald-500/5" />
          <StatCard icon={ShieldAlert} label="Expiring Soon" value={stats.expiring_soon} color="text-neon-yellow" delay={0.1} gradient="from-yellow-500/5 to-amber-500/5" />
          <StatCard icon={ShieldX} label="Expired" value={stats.expired} color="text-neon-red" delay={0.15} gradient="from-red-500/5 to-rose-500/5" />
          <StatCard icon={IndianRupee} label="Total Value" value={`₹${(stats.total_saved_value / 1000).toFixed(0)}k`} color="text-neon-purple" delay={0.2} gradient="from-purple-500/5 to-fuchsia-500/5" />
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products, brands, models..."
            className="w-full pl-11 pr-4 py-3 rounded-xl bg-vault-800 border border-white/10 text-white placeholder-slate-500 focus:border-neon-blue focus:outline-none transition-all"
          />
        </div>
        <Link
          to="/add-product"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-neon-blue to-neon-cyan text-white font-medium hover:shadow-lg hover:shadow-neon-blue/30 transition-all shrink-0"
        >
          <PlusCircle className="w-5 h-5" />
          Add Product
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="flex items-center gap-1 mr-2">
          <Filter className="w-4 h-4 text-slate-500" />
          <span className="text-xs text-slate-400 uppercase tracking-wider">Status:</span>
        </div>
        {filters.map((f) => (
          <button
            key={f}
            onClick={() => setStatusFilter(f)}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
              statusFilter === f
                ? 'bg-neon-blue/20 text-neon-blue border border-neon-blue/30'
                : 'bg-white/5 text-slate-400 border border-white/10 hover:border-white/20'
            }`}
          >
            {f === 'All' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 mb-8">
        <div className="flex items-center gap-1 mr-2">
          <Package className="w-4 h-4 text-slate-400" />
          <span className="text-xs text-slate-400 uppercase tracking-wider">Category:</span>
        </div>
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCategoryFilter(c)}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
              categoryFilter === c
                ? 'bg-neon-cyan/20 text-neon-cyan border border-neon-cyan/30'
                : 'bg-white/5 text-slate-400 border border-white/10 hover:border-white/20'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Products Grid */}
      {filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-20"
        >
          <Shield className="w-16 h-16 text-slate-600 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-slate-300 mb-2">
            {products.length === 0 ? 'Your vault is empty' : 'No matching products'}
          </h3>
          <p className="text-slate-400 mb-6">
            {products.length === 0
              ? 'Add your first product and start protecting your warranties.'
              : 'Try adjusting your search or filters.'}
          </p>
          {products.length === 0 && (
            <Link
              to="/add-product"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-neon-blue/15 text-neon-blue font-medium hover:bg-neon-blue/25 transition-all"
            >
              <PlusCircle className="w-5 h-5" />
              Add Your First Product
            </Link>
          )}
        </motion.div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <AnimatePresence>
            {filtered.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}
