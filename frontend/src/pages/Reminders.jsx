import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Bell, AlertTriangle, Wrench, FileText, Shield, ArrowLeft, ChevronRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../services/api'

const severityStyles = {
  critical: 'bg-red-500/10 border-red-500/20 text-red-400',
  high: 'bg-orange-500/10 border-orange-500/20 text-orange-400',
  warning: 'bg-yellow-500/10 border-yellow-500/20 text-yellow-400',
}

const severityDot = { critical: 'bg-red-500', high: 'bg-orange-500', warning: 'bg-yellow-500' }

export default function Reminders() {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/reminders/')
      .then(({ data }) => setData(data))
      .catch(() => toast.error('Failed to load reminders'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}>
          <Bell className="w-12 h-12 text-neon-blue" />
        </motion.div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 relative z-10">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <button onClick={() => navigate('/dashboard')} className="flex items-center gap-2 text-slate-300 hover:text-white mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Dashboard
        </button>

        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white mb-1">Smart Reminders</h1>
            <p className="text-slate-300">Stay on top of warranties and maintenance</p>
          </div>
          {data?.summary && (
            <div className="flex gap-3">
              {data.summary.critical > 0 && (
                <div className="glass-card rounded-xl px-4 py-2 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  <span className="text-sm font-medium text-red-400">{data.summary.critical} Critical</span>
                </div>
              )}
              <div className="glass-card rounded-xl px-4 py-2">
                <span className="text-sm text-slate-300">{data.summary.total_alerts} Total Alerts</span>
              </div>
            </div>
          )}
        </div>

        {/* Warranty Alerts */}
        {data?.warranty_alerts?.length > 0 && (
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5 text-neon-yellow" /> Warranty Alerts
            </h2>
            <div className="space-y-3">
              {data.warranty_alerts.map((alert, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className={`p-4 rounded-xl border ${severityStyles[alert.severity] || 'bg-white/5 border-white/10 text-slate-400'}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <div className={`w-2 h-2 rounded-full mt-2 ${severityDot[alert.severity] || 'bg-slate-500'}`} />
                      <div>
                        <p className="text-sm font-medium text-white">{alert.product_name}</p>
                        <p className="text-sm mt-0.5">{alert.message}</p>
                        <p className="text-xs text-slate-400 mt-1">{alert.action}</p>
                      </div>
                    </div>
                    <button onClick={() => navigate(`/product/${alert.product_id}`)} className="text-neon-blue hover:text-neon-cyan transition-colors p-1">
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* Maintenance Alerts */}
        {data?.maintenance_alerts?.length > 0 && (
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Wrench className="w-5 h-5 text-neon-cyan" /> Maintenance Alerts
            </h2>
            <div className="space-y-3">
              {data.maintenance_alerts.map((alert, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className={`p-4 rounded-xl border ${severityStyles[alert.severity] || 'bg-white/5 border-white/10 text-slate-400'}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <div className={`w-2 h-2 rounded-full mt-2 ${severityDot[alert.severity] || 'bg-slate-500'}`} />
                      <div>
                        <p className="text-sm font-medium text-white">{alert.product_name}</p>
                        <p className="text-sm mt-0.5">{alert.message}</p>
                        <p className="text-xs text-slate-400 mt-1">{alert.action}</p>
                      </div>
                    </div>
                    <button onClick={() => navigate(`/product/${alert.product_id}`)} className="text-neon-blue hover:text-neon-cyan transition-colors p-1">
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* Action Items */}
        {data?.action_items?.length > 0 && (
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-neon-blue" /> Action Items
            </h2>
            <div className="space-y-3">
              {data.action_items.map((item, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="p-4 rounded-xl bg-white/[0.03] border border-white/10"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-white">{item.product_name}</p>
                      <p className="text-xs text-slate-300 mt-0.5">{item.message}</p>
                    </div>
                    <button onClick={() => navigate(`/product/${item.product_id}`)} className="text-neon-blue hover:text-neon-cyan transition-colors p-1">
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* All clear */}
        {!data?.warranty_alerts?.length && !data?.maintenance_alerts?.length && !data?.action_items?.length && (
          <div className="text-center py-20">
            <Shield className="w-16 h-16 text-neon-green mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">All Clear!</h3>
            <p className="text-slate-300">No alerts or action items. Your products are well-managed.</p>
          </div>
        )}
      </motion.div>
    </div>
  )
}
