import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Shield, ShieldAlert, ShieldX, ShieldQuestion, FileText, Calendar, ChevronRight, MapPin } from 'lucide-react'
import { format } from 'date-fns'

const statusConfig = {
  active: { icon: Shield, label: 'Protected', color: '#10b981', ring: 'from-green-500 to-emerald-400', bg: 'bg-green-500/10 text-green-400 border-green-500/20' },
  expiring: { icon: ShieldAlert, label: 'Expiring', color: '#f59e0b', ring: 'from-yellow-500 to-amber-400', bg: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20' },
  expired: { icon: ShieldX, label: 'Expired', color: '#ef4444', ring: 'from-red-500 to-rose-400', bg: 'bg-red-500/10 text-red-400 border-red-500/20' },
  unknown: { icon: ShieldQuestion, label: 'No Warranty', color: '#64748b', ring: 'from-slate-500 to-slate-400', bg: 'bg-slate-500/10 text-slate-400 border-slate-500/20' },
}

const categoryIcons = {
  Electronics: '🔌', Mobile: '📱', Laptop: '💻', Appliances: '🏠',
  AC: '❄️', Refrigerator: '🧊', 'Washing Machine': '🫧', TV: '📺', Kitchen: '🍳', Furniture: '🪑',
}

function MiniRing({ days, maxDays = 365, color }) {
  const pct = days === null ? 0 : Math.max(0, Math.min(100, (days / maxDays) * 100))
  const circumference = 2 * Math.PI * 18
  const offset = circumference - (pct / 100) * circumference

  return (
    <svg className="w-11 h-11 -rotate-90" viewBox="0 0 44 44">
      <circle cx="22" cy="22" r="18" strokeWidth="3" stroke="rgba(255,255,255,0.05)" fill="none" />
      <motion.circle
        cx="22" cy="22" r="18" strokeWidth="3" fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeDasharray={circumference}
        initial={{ strokeDashoffset: circumference }}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 1, ease: 'easeOut', delay: 0.3 }}
      />
      <text x="22" y="24" textAnchor="middle" fill={color} fontSize="10" fontWeight="700" transform="rotate(90, 22, 22)">
        {days !== null && days >= 0 ? days : '—'}
      </text>
    </svg>
  )
}

export default function ProductCard({ product, index }) {
  const st = statusConfig[product.warranty_status] || statusConfig.unknown
  const Icon = st.icon

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ delay: index * 0.06, duration: 0.4 }}
      whileHover={{ y: -6, transition: { duration: 0.2 } }}
      className="relative group"
    >
      {/* Gradient glow on hover */}
      <div className={`absolute -inset-[1px] rounded-2xl bg-gradient-to-r ${st.ring} opacity-0 group-hover:opacity-30 transition-opacity duration-500 blur-sm`} />

      <Link
        to={`/product/${product.id}`}
        className="glass-card rounded-2xl p-5 block relative overflow-hidden"
      >
        {/* Shimmer effect on hover */}
        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.03] to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
        </div>

        <div className="relative z-10">
          {/* Top row: category icon + name + status */}
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-white/[0.07] flex items-center justify-center text-xl shrink-0">
                {categoryIcons[product.category] || '📦'}
              </div>
              <div className="min-w-0">
                <h3 className="font-semibold text-white group-hover:text-neon-blue transition-colors truncate">
                  {product.name}
                </h3>
                <p className="text-xs text-slate-400 truncate">
                  {product.brand} {product.model}
                </p>
              </div>
            </div>
            <div className={`shrink-0 ml-2 px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 border ${st.bg}`}>
              <Icon className="w-3 h-3" />
              {st.label}
            </div>
          </div>

          {/* Middle: ring + stats */}
          <div className="flex items-center gap-4 mb-4">
            <MiniRing days={product.days_left} color={st.color} />
            <div className="flex-1 grid grid-cols-2 gap-2">
              <div className="p-2 rounded-lg bg-white/[0.05]">
                <p className="text-[10px] text-slate-400 uppercase tracking-wider">Docs</p>
                <p className="text-sm font-bold text-neon-cyan flex items-center gap-1">
                  <FileText className="w-3 h-3" /> {product.document_count}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-white/[0.05]">
                <p className="text-[10px] text-slate-400 uppercase tracking-wider">Value</p>
                <p className="text-sm font-bold text-neon-purple">
                  {product.purchase_price ? `₹${(product.purchase_price / 1000).toFixed(0)}k` : '—'}
                </p>
              </div>
            </div>
          </div>

          {/* Warranty progress bar */}
          {product.days_left !== null && product.days_left >= 0 && (
            <div className="mb-3">
              <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, (product.days_left / 365) * 100)}%` }}
                  transition={{ duration: 1, ease: 'easeOut', delay: 0.4 }}
                  className={`h-full rounded-full bg-gradient-to-r ${st.ring}`}
                />
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between text-xs text-slate-400">
            <div className="flex items-center gap-3">
              {product.purchase_date && (
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {format(new Date(product.purchase_date), 'MMM yyyy')}
                </span>
              )}
              {product.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {product.location}
                </span>
              )}
            </div>
            <span className="flex items-center gap-0.5 text-neon-blue opacity-0 group-hover:opacity-100 transition-all group-hover:translate-x-1">
              Details <ChevronRight className="w-3 h-3" />
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  )
}
