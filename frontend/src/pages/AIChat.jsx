import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft, Send, Bot, User, Shield, Sparkles, Brain,
  Copy, ChevronRight, AlertTriangle, CheckCircle2, XCircle,
  HelpCircle, FileText, Zap, Loader2
} from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../services/api'
import AgentGraph from '../components/AgentGraph'

const SUGGESTIONS = [
  'Is screen damage covered?',
  'Is battery replacement covered?',
  'What exclusions apply?',
  'What documents am I missing?',
  'Should I repair or replace?',
  'Draft a service request for me',
]

export default function AIChat() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [product, setProduct] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [graphInfo, setGraphInfo] = useState(null)
  const [currentTrace, setCurrentTrace] = useState([])
  const [graphRunning, setGraphRunning] = useState(false)
  const chatEnd = useRef(null)

  useEffect(() => {
    api.get(`/products/${id}`)
      .then(({ data }) => setProduct(data))
      .catch(() => navigate('/dashboard'))

    api.get('/agent/graph-info')
      .then(({ data }) => setGraphInfo(data))
      .catch(() => {})
  }, [id])

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async (text) => {
    if (!text?.trim() || loading) return
    const userMsg = { role: 'user', content: text, time: new Date() }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setLoading(true)
    setGraphRunning(true)
    setCurrentTrace([])

    // Simulate trace animation
    const nodeOrder = ['warranty_scanner', 'coverage_analyzer', 'document_auditor', 'risk_advisor', 'action_planner']
    for (let i = 0; i < nodeOrder.length; i++) {
      await new Promise((r) => setTimeout(r, 400))
      setCurrentTrace((prev) => [...prev, { node: nodeOrder[i], label: nodeOrder[i], status: 'completed', summary: 'Processing...' }])
    }

    try {
      const { data } = await api.post('/agent/chat', { product_id: id, question: text })

      setCurrentTrace(data.trace || [])
      setGraphRunning(false)

      const sections = []

      // Coverage badge
      const cr = data.agent_result?.coverage_result
      if (cr) {
        const badges = {
          likely_covered: { icon: '✅', label: 'Likely Covered', cls: 'text-neon-green bg-neon-green/10 border-neon-green/30' },
          not_covered: { icon: '❌', label: 'Not Covered', cls: 'text-neon-red bg-neon-red/10 border-neon-red/30' },
          partially_covered: { icon: '⚠️', label: 'Partially Covered', cls: 'text-neon-yellow bg-neon-yellow/10 border-neon-yellow/30' },
          unknown: { icon: '❓', label: 'Unknown', cls: 'text-slate-400 bg-white/5 border-white/10' },
        }
        sections.push({ type: 'badge', data: badges[cr] || badges.unknown })
      }

      // LLM response
      if (data.response) {
        sections.push({ type: 'text', content: data.response })
      }

      // Readiness score
      if (data.agent_result?.readiness_score !== undefined) {
        sections.push({ type: 'readiness', score: data.agent_result.readiness_score })
      }

      // Priority actions
      if (data.agent_result?.priority_actions?.length > 0) {
        sections.push({ type: 'actions', items: data.agent_result.priority_actions })
      }

      // Service draft
      if (data.agent_result?.service_draft) {
        sections.push({ type: 'draft', content: data.agent_result.service_draft })
      }

      const assistantMsg = {
        role: 'assistant',
        sections,
        trace: data.trace || [],
        ragSources: data.rag_sources || 0,
        llmInfo: data.llm_info || {},
        time: new Date(),
      }

      setMessages((prev) => [...prev, assistantMsg])
    } catch (err) {
      toast.error('Agent failed to respond')
      setGraphRunning(false)
    } finally {
      setLoading(false)
    }
  }

  if (!product) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}>
          <Shield className="w-12 h-12 text-neon-blue" />
        </motion.div>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 relative z-10 flex flex-col" style={{ height: 'calc(100vh - 64px)' }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4 shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(`/product/${id}`)} className="text-slate-400 hover:text-white transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-neon-purple to-neon-blue flex items-center justify-center">
              <Brain className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-white">AI Warranty Agent</h1>
              <p className="text-[10px] text-slate-500">{product.brand} {product.model} · LangGraph + RAG</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {graphInfo?.llm_status && (
            <span className={`text-[10px] px-2 py-0.5 rounded-full border ${
              graphInfo.llm_status.available
                ? 'text-neon-green border-neon-green/30 bg-neon-green/10'
                : 'text-slate-500 border-white/10 bg-white/5'
            }`}>
              {graphInfo.llm_status.provider === 'anthropic' ? 'Claude' :
               graphInfo.llm_status.provider === 'openai' ? 'GPT-4' : 'Rule-based'}
            </span>
          )}
        </div>
      </div>

      {/* Agent Graph */}
      <div className="shrink-0 mb-4">
        <AgentGraph trace={currentTrace} running={graphRunning} />
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-1 min-h-0">
        {messages.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-12"
          >
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-neon-purple/20 to-neon-blue/20 border border-neon-purple/20 flex items-center justify-center mx-auto mb-4">
              <Bot className="w-8 h-8 text-neon-purple" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">Ask me about your warranty</h3>
            <p className="text-sm text-slate-300 mb-6 max-w-md mx-auto">
              I'll analyze your warranty documents, check coverage, assess risks, and prepare claims using a multi-node AI pipeline.
            </p>
            <div className="flex flex-wrap gap-2 justify-center max-w-lg mx-auto">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => sendMessage(s)}
                  className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-300 hover:border-neon-blue/30 hover:text-white transition-all"
                >
                  {s}
                </button>
              ))}
            </div>
          </motion.div>
        )}

        <AnimatePresence>
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-neon-purple to-neon-blue flex items-center justify-center shrink-0 mt-1">
                  <Bot className="w-4 h-4 text-white" />
                </div>
              )}

              <div className={`max-w-[80%] ${msg.role === 'user' ? 'order-first' : ''}`}>
                {msg.role === 'user' ? (
                  <div className="px-4 py-3 rounded-2xl rounded-tr-sm bg-neon-blue/20 border border-neon-blue/20 text-white text-sm">
                    {msg.content}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {msg.sections?.map((section, j) => (
                      <div key={j}>
                        {section.type === 'badge' && (
                          <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium ${section.data.cls}`}>
                            <span>{section.data.icon}</span> {section.data.label}
                          </div>
                        )}

                        {section.type === 'text' && (
                          <div className="glass-card rounded-2xl rounded-tl-sm p-4">
                            <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">{section.content}</p>
                          </div>
                        )}

                        {section.type === 'readiness' && (
                          <div className="glass-card rounded-xl p-3 flex items-center gap-3">
                            <div className="relative w-10 h-10">
                              <svg className="w-full h-full -rotate-90">
                                <circle cx="20" cy="20" r="16" strokeWidth="3" stroke="rgba(255,255,255,0.05)" fill="none" />
                                <circle
                                  cx="20" cy="20" r="16" strokeWidth="3" fill="none"
                                  stroke={section.score >= 70 ? '#10b981' : section.score >= 40 ? '#f59e0b' : '#ef4444'}
                                  strokeLinecap="round"
                                  strokeDasharray={`${2 * Math.PI * 16}`}
                                  strokeDashoffset={`${2 * Math.PI * 16 * (1 - section.score / 100)}`}
                                />
                              </svg>
                              <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white">
                                {Math.round(section.score)}
                              </span>
                            </div>
                            <div>
                              <span className="text-xs font-medium text-white">Claim Readiness</span>
                              <p className="text-[10px] text-slate-400">
                                {section.score >= 70 ? 'Ready to file' : section.score >= 40 ? 'Needs improvement' : 'Not ready'}
                              </p>
                            </div>
                          </div>
                        )}

                        {section.type === 'actions' && (
                          <div className="glass-card rounded-xl p-3 space-y-2">
                            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Priority Actions</span>
                            {section.items.map((a, k) => (
                              <div key={k} className="flex items-start gap-2 text-xs">
                                <ChevronRight className="w-3 h-3 text-neon-blue shrink-0 mt-0.5" />
                                <div>
                                  <span className="text-slate-200">{a.action}</span>
                                  {a.impact && <span className="text-slate-500 ml-1">— {a.impact}</span>}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {section.type === 'draft' && (
                          <div className="glass-card rounded-xl p-3">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                <FileText className="w-3 h-3" /> Service Draft
                              </span>
                              <button
                                onClick={() => { navigator.clipboard.writeText(section.content); toast.success('Copied!') }}
                                className="text-[10px] text-neon-blue hover:text-neon-cyan flex items-center gap-1"
                              >
                                <Copy className="w-3 h-3" /> Copy
                              </button>
                            </div>
                            <pre className="text-[11px] text-slate-300 whitespace-pre-wrap font-mono bg-vault-800 rounded-lg p-3 max-h-40 overflow-y-auto">
                              {section.content}
                            </pre>
                          </div>
                        )}
                      </div>
                    ))}

                    {/* Footer meta */}
                    <div className="flex items-center gap-3 text-[9px] text-slate-600 pl-1">
                      <span>LangGraph · {msg.trace?.length || 0} nodes</span>
                      {msg.ragSources > 0 && <span>RAG: {msg.ragSources} sources</span>}
                      <span>{msg.llmInfo?.provider === 'fallback' ? 'Rule-based' : msg.llmInfo?.model || 'AI'}</span>
                    </div>
                  </div>
                )}
              </div>

              {msg.role === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-neon-blue/20 flex items-center justify-center shrink-0 mt-1">
                  <User className="w-4 h-4 text-neon-blue" />
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex gap-3"
          >
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-neon-purple to-neon-blue flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4 text-white" />
            </div>
            <div className="glass-card rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-2">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
              >
                <Loader2 className="w-4 h-4 text-neon-blue" />
              </motion.div>
              <span className="text-xs text-slate-300">Analyzing through agent pipeline...</span>
            </div>
          </motion.div>
        )}

        <div ref={chatEnd} />
      </div>

      {/* Input */}
      <div className="shrink-0">
        <div className="glass rounded-xl p-2 flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage(input)}
            placeholder="Ask about your warranty coverage..."
            className="flex-1 px-4 py-3 bg-transparent text-white placeholder-slate-500 focus:outline-none text-sm"
            disabled={loading}
          />
          <button
            onClick={() => sendMessage(input)}
            disabled={loading || !input.trim()}
            className="px-5 py-3 rounded-lg bg-gradient-to-r from-neon-purple to-neon-blue text-white font-medium flex items-center gap-2 hover:shadow-lg hover:shadow-neon-purple/20 transition-all disabled:opacity-50 shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <p className="text-[10px] text-slate-600 text-center mt-2">
          Powered by LangGraph · RAG with ChromaDB · {graphInfo?.llm_status?.available ? graphInfo.llm_status.model : 'Rule-based fallback'}
        </p>
      </div>
    </div>
  )
}
