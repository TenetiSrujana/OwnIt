import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  BarChart3, PieChart, TrendingUp, Shield, IndianRupee,
  ArrowLeft, Percent, AlertTriangle
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart as RPieChart, Pie, Cell,
  AreaChart, Area
} from 'recharts'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../services/api'

const COLORS = ['#f97316', '#f59e0b', '#ec4899', '#10b981', '#eab308', '#ef4444', '#8b5cf6', '#14b8a6']
const STATUS_COLORS = { active: '#10b981', expiring: '#f59e0b', expired: '#ef4444', unknown: '#64748b' }

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="glass rounded-xl px-4 py-3 text-xs border border-white/10 shadow-xl">
      <p className="text-slate-300 mb-1 font-medium">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }} className="font-semibold">
          {p.name}: {typeof p.value === 'number' && p.value > 100 ? `₹${(p.value / 1000).toFixed(1)}k` : p.value}
        </p>
      ))}
    </div>
  )
}

function AnimatedValue({ value, prefix = '', suffix = '' }) {
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    const num = typeof value === 'number' ? value : parseFloat(value) || 0
    let start = 0
    const duration = 1000
    const step = (ts) => {
      if (!start) start = ts
      const p = Math.min((ts - start) / duration, 1)
      setDisplay(p * num)
      if (p < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [value])
  return <>{prefix}{Math.round(display).toLocaleString()}{suffix}</>
}

function ProtectionRing({ rate }) {
  const circumference = 2 * Math.PI * 52
  const offset = circumference - (rate / 100) * circumference
  const color = rate >= 70 ? '#10b981' : rate >= 40 ? '#f59e0b' : '#ef4444'

  return (
    <div className="relative w-32 h-32">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="52" strokeWidth="6" stroke="rgba(255,255,255,0.05)" fill="none" />
        <motion.circle
          cx="60" cy="60" r="52" strokeWidth="6" fill="none" stroke={color}
          strokeLinecap="round" strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.5, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold text-white">{rate}%</span>
        <span className="text-[10px] text-slate-300">Protected</span>
      </div>
    </div>
  )
}

function AnalyticCard({ icon: Icon, label, value, color, gradient, delay }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="glass-card-interactive rounded-2xl p-5 relative overflow-hidden group"
    >
      <div className={`absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-br ${gradient}`} />
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-slate-300">{label}</span>
          <Icon className={`w-5 h-5 ${color}`} />
        </div>
        <p className="text-2xl font-bold text-white">{value}</p>
      </div>
    </motion.div>
  )
}

export default function Analytics() {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/products/insights/analytics')
      .then(({ data }) => setData(data))
      .catch(() => toast.error('Failed to load analytics'))
      .finally(() => setLoading(false))
  }, [])

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}>
          <BarChart3 className="w-12 h-12 text-neon-blue" />
        </motion.div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 relative z-10">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <button onClick={() => navigate('/dashboard')} className="flex items-center gap-2 text-slate-300 hover:text-white mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Dashboard
        </button>

        {/* Header with protection ring */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-white mb-1">Warranty Analytics</h1>
            <p className="text-slate-300">Deep insights into your product portfolio</p>
          </div>
          <ProtectionRing rate={data.protection_rate} />
        </div>

        {/* Top Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <AnalyticCard icon={IndianRupee} label="Total Value" value={<><AnimatedValue value={data.total_value / 1000} prefix="₹" suffix="k" /></>} color="text-neon-purple" gradient="from-purple-500/5 to-fuchsia-500/5" delay={0} />
          <AnalyticCard icon={Shield} label="Protected Value" value={<><AnimatedValue value={data.protected_value / 1000} prefix="₹" suffix="k" /></>} color="text-neon-green" gradient="from-green-500/5 to-emerald-500/5" delay={0.05} />
          <AnalyticCard icon={AlertTriangle} label="At Risk" value={<><AnimatedValue value={(data.total_value - data.protected_value) / 1000} prefix="₹" suffix="k" /></>} color="text-neon-red" gradient="from-red-500/5 to-rose-500/5" delay={0.1} />
          <AnalyticCard icon={Percent} label="Protection Rate" value={<><AnimatedValue value={data.protection_rate} suffix="%" /></>} color="text-neon-cyan" gradient="from-amber-500/5 to-orange-500/5" delay={0.15} />
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Category Breakdown */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="glass-card rounded-2xl p-6">
            <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-neon-blue" /> Products by Category
            </h3>
            {data.by_category.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={data.by_category} barSize={32}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" name="Products" radius={[6, 6, 0, 0]} animationDuration={1200}>
                    {data.by_category.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-slate-500 text-sm py-10 text-center">No products yet</p>
            )}
          </motion.div>

          {/* Warranty Status */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="glass-card rounded-2xl p-6">
            <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
              <PieChart className="w-5 h-5 text-neon-green" /> Warranty Status
            </h3>
            {data.by_status.length > 0 ? (
              <div className="flex items-center">
                <ResponsiveContainer width="60%" height={260}>
                  <RPieChart>
                    <Pie
                      data={data.by_status}
                      cx="50%" cy="50%"
                      innerRadius={55} outerRadius={90}
                      paddingAngle={4} dataKey="count" nameKey="name"
                      animationDuration={1200}
                    >
                      {data.by_status.map((entry) => <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#64748b'} />)}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </RPieChart>
                </ResponsiveContainer>
                <div className="w-[40%] space-y-3">
                  {data.by_status.map((s) => (
                    <div key={s.name} className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ background: STATUS_COLORS[s.name] || '#64748b' }} />
                      <div>
                        <p className="text-xs text-slate-400 capitalize">{s.name}</p>
                        <p className="text-sm font-bold text-white">{s.count}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-slate-500 text-sm py-10 text-center">No data yet</p>
            )}
          </motion.div>

          {/* Spending Over Time */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="glass-card rounded-2xl p-6 lg:col-span-2">
            <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-neon-purple" /> Purchase Spending Over Time
            </h3>
            {data.by_month.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={data.by_month}>
                  <defs>
                    <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="month" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="spent" name="Spent" stroke="#8b5cf6" fill="url(#spendGrad)" strokeWidth={2.5} dot={{ fill: '#8b5cf6', r: 4 }} activeDot={{ r: 6, fill: '#a78bfa' }} animationDuration={1500} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="py-10 text-center">
                <TrendingUp className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <p className="text-slate-500 text-sm">Add purchase dates to see spending trends</p>
              </div>
            )}
          </motion.div>

          {/* Value by Category */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="glass-card rounded-2xl p-6 lg:col-span-2">
            <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
              <IndianRupee className="w-5 h-5 text-neon-cyan" /> Value by Category
            </h3>
            {data.by_category.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={data.by_category} barSize={40}>
                  <defs>
                    <linearGradient id="valGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={1} />
                      <stop offset="95%" stopColor="#f97316" stopOpacity={1} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="value" name="Value" radius={[6, 6, 0, 0]} fill="url(#valGrad)" animationDuration={1200} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-slate-500 text-sm py-10 text-center">No data yet</p>
            )}
          </motion.div>
        </div>
      </motion.div>
    </div>
  )
}
