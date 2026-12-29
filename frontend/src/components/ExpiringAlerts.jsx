import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, AlertTriangle, Clock, ChevronRight, X } from 'lucide-react'
import api from '../services/api'

const urgencyStyles = {
  critical: { bg: 'bg-red-500/10', border: 'border-red-500/30', text: 'text-red-400', icon: AlertTriangle },
  high: { bg: 'bg-orange-500/10', border: 'border-orange-500/30', text: 'text-orange-400', icon: AlertTriangle },
  medium: { bg: 'bg-yellow-500/10', border: 'border-yellow-500/30', text: 'text-yellow-400', icon: Clock },
  low: { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-400', icon: Clock },
}

export default function ExpiringAlerts() {
  const [alerts, setAlerts] = useState([])
  const [dismissed, setDismissed] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/products/insights/expiring')
      .then(({ data }) => setAlerts(data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const visible = alerts.filter((a) => !dismissed.includes(a.product_id))

  if (loading || visible.length === 0) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-6"
    >
      <div className="flex items-center gap-2 mb-3">
        <Bell className="w-4 h-4 text-neon-yellow" />
        <h3 className="text-sm font-semibold text-neon-yellow uppercase tracking-wider">Warranty Alerts</h3>
        <span className="px-2 py-0.5 rounded-full bg-neon-yellow/15 text-neon-yellow text-xs font-bold">{visible.length}</span>
      </div>
      <div className="space-y-2">
        <AnimatePresence>
          {visible.map((alert) => {
            const style = urgencyStyles[alert.urgency] || urgencyStyles.low
            const Icon = style.icon
            return (
              <motion.div
                key={alert.product_id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20, height: 0 }}
                className={`${style.bg} border ${style.border} rounded-xl px-4 py-3 flex items-center justify-between group`}
              >
                <Link to={`/product/${alert.product_id}`} className="flex items-center gap-3 flex-1 min-w-0">
                  <Icon className={`w-5 h-5 ${style.text} shrink-0`} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {alert.name}
                      <span className="text-slate-400 ml-2 font-normal">{alert.brand} {alert.model}</span>
                    </p>
                    <p className={`text-xs ${style.text}`}>
                      {alert.days_left <= 0 ? 'Expires today!' :
                       alert.days_left === 1 ? 'Expires tomorrow!' :
                       `Expires in ${alert.days_left} days`}
                      {alert.purchase_price > 0 && ` · ₹${(alert.purchase_price / 1000).toFixed(0)}k at risk`}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white transition-colors shrink-0" />
                </Link>
                <button
                  onClick={(e) => { e.preventDefault(); setDismissed([...dismissed, alert.product_id]) }}
                  className="ml-2 p-1 rounded-lg text-slate-500 hover:text-white hover:bg-white/10 transition-all shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}
