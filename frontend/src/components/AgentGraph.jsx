import { motion } from 'framer-motion'
import { Shield, Search, FileCheck, TrendingUp, ClipboardList, Zap } from 'lucide-react'

const nodeIcons = {
  warranty_scanner: Shield,
  coverage_analyzer: Search,
  document_auditor: FileCheck,
  risk_advisor: TrendingUp,
  action_planner: ClipboardList,
}

const nodeColors = {
  idle: 'border-white/10 bg-white/[0.02] text-slate-500',
  running: 'border-neon-blue/50 bg-neon-blue/10 text-neon-blue shadow-lg shadow-neon-blue/20',
  completed: 'border-neon-green/40 bg-neon-green/10 text-neon-green',
  error: 'border-neon-red/40 bg-neon-red/10 text-neon-red',
}

const nodes = [
  { id: 'warranty_scanner', label: 'Warranty\nScanner' },
  { id: 'coverage_analyzer', label: 'Coverage\nAnalyzer' },
  { id: 'document_auditor', label: 'Document\nAuditor' },
  { id: 'risk_advisor', label: 'Risk\nAdvisor' },
  { id: 'action_planner', label: 'Action\nPlanner' },
]

export default function AgentGraph({ trace = [], running = false }) {
  const completedNodes = new Set(trace.map((t) => t.node))
  const currentIndex = trace.length

  return (
    <div className="glass-card rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Zap className="w-4 h-4 text-neon-cyan" />
        <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
          LangGraph Agent Pipeline
        </span>
        {running && (
          <motion.span
            animate={{ opacity: [1, 0.4, 1] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="text-xs text-neon-blue ml-auto"
          >
            Processing...
          </motion.span>
        )}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {nodes.map((node, i) => {
          const Icon = nodeIcons[node.id] || Shield
          const isCompleted = completedNodes.has(node.id)
          const isRunning = running && i === currentIndex
          const status = isRunning ? 'running' : isCompleted ? 'completed' : 'idle'
          const traceEntry = trace.find((t) => t.node === node.id)

          return (
            <div key={node.id} className="flex items-center shrink-0">
              <motion.div
                initial={false}
                animate={isRunning ? { scale: [1, 1.05, 1] } : { scale: 1 }}
                transition={isRunning ? { duration: 1, repeat: Infinity } : {}}
                className="relative group"
              >
                <div className={`w-16 h-16 rounded-xl border-2 flex flex-col items-center justify-center transition-all duration-500 ${nodeColors[status]}`}>
                  <Icon className="w-5 h-5 mb-0.5" />
                  <span className="text-[8px] font-medium text-center leading-tight whitespace-pre-line">
                    {node.label}
                  </span>
                </div>

                {isRunning && (
                  <motion.div
                    className="absolute inset-0 rounded-xl border-2 border-neon-blue/40"
                    animate={{ scale: [1, 1.2], opacity: [0.5, 0] }}
                    transition={{ duration: 1, repeat: Infinity }}
                  />
                )}

                {traceEntry && (
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20">
                    <div className="mt-2 w-56 p-3 rounded-lg bg-vault-800 border border-white/10 shadow-xl text-left">
                      <p className="text-[10px] text-slate-300 leading-relaxed">{traceEntry.summary}</p>
                    </div>
                  </div>
                )}
              </motion.div>

              {i < nodes.length - 1 && (
                <div className="relative mx-1">
                  <div className={`w-6 h-0.5 transition-colors duration-500 ${
                    isCompleted && completedNodes.has(nodes[i + 1]?.id) ? 'bg-neon-green/50' :
                    isCompleted ? 'bg-neon-blue/30' : 'bg-white/10'
                  }`} />
                  {isCompleted && !completedNodes.has(nodes[i + 1]?.id) && running && (
                    <motion.div
                      className="absolute top-0 left-0 h-0.5 bg-neon-blue"
                      animate={{ width: ['0%', '100%'] }}
                      transition={{ duration: 0.5, repeat: Infinity }}
                    />
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {trace.length > 0 && !running && (
        <div className="mt-3 pt-3 border-t border-white/5">
          <div className="flex items-center gap-4 text-[10px] text-slate-500">
            <span>{trace.length} nodes executed</span>
            <span>Engine: LangGraph</span>
            <span className="text-neon-green">Pipeline complete</span>
          </div>
        </div>
      )}
    </div>
  )
}
