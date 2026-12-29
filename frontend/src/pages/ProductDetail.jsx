import { useEffect, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useDropzone } from 'react-dropzone'
import {
  ArrowLeft, Shield, ShieldAlert, ShieldX, ShieldQuestion,
  Upload, FileText, Trash2, Calendar, MapPin, User, Hash,
  MessageSquare, Send, AlertTriangle, CheckCircle2, XCircle,
  HelpCircle, Wrench, TrendingDown, Clock, Sparkles, ChevronRight,
  Download, PlusCircle, Copy, Brain, QrCode,
  Wrench as WrenchIcon, Plus, Check,
  HeartPulse, ArrowRightLeft, FileWarning, Clipboard
} from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import api from '../services/api'

const statusConfig = {
  active: { icon: Shield, class: 'status-active', label: 'Protected', color: '#10b981' },
  expiring: { icon: ShieldAlert, class: 'status-expiring', label: 'Expiring Soon', color: '#f59e0b' },
  expired: { icon: ShieldX, class: 'status-expired', label: 'Expired', color: '#ef4444' },
  unknown: { icon: ShieldQuestion, class: 'status-unknown', label: 'No Warranty', color: '#94a3b8' },
}

const docTypes = [
  { value: 'invoice', label: 'Invoice / Bill' },
  { value: 'warranty_card', label: 'Warranty Card' },
  { value: 'extended_warranty', label: 'Extended Warranty' },
  { value: 'service_receipt', label: 'Service Receipt' },
  { value: 'product_photo', label: 'Product Photo' },
  { value: 'other', label: 'Other Document' },
]

function WarrantyDNA({ dna }) {
  if (!dna) return null
  const entries = Object.entries(dna)
  return (
    <div className="space-y-3">
      {entries.map(([key, val]) => (
        <div key={key}>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-slate-300 capitalize">{key.replace(/_/g, ' ')}</span>
            <span className={`text-xs font-mono ${val >= 70 ? 'text-neon-green' : val >= 30 ? 'text-neon-yellow' : 'text-neon-red'}`}>
              {val}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-vault-800 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${val}%` }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
              className={`h-full rounded-full ${
                val >= 70 ? 'bg-gradient-to-r from-green-500 to-emerald-400' :
                val >= 30 ? 'bg-gradient-to-r from-yellow-500 to-amber-400' :
                'bg-gradient-to-r from-red-500 to-rose-400'
              }`}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

function ReadinessRing({ score }) {
  const circumference = 2 * Math.PI * 60
  const offset = circumference - (score / 100) * circumference
  const color = score >= 70 ? '#10b981' : score >= 40 ? '#f59e0b' : '#ef4444'

  return (
    <div className="relative w-40 h-40 mx-auto">
      <svg className="w-full h-full -rotate-90">
        <circle cx="80" cy="80" r="60" strokeWidth="8" stroke="rgba(255,255,255,0.05)" fill="none" />
        <motion.circle
          cx="80" cy="80" r="60" strokeWidth="8" fill="none"
          stroke={color}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.5, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold text-white">{Math.round(score)}</span>
        <span className="text-xs text-slate-300">Readiness</span>
      </div>
    </div>
  )
}

export default function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [product, setProduct] = useState(null)
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploadType, setUploadType] = useState('invoice')
  const [uploading, setUploading] = useState(false)
  const [question, setQuestion] = useState('')
  const [checking, setChecking] = useState(false)
  const [coverageResult, setCoverageResult] = useState(null)
  const [activeTab, setActiveTab] = useState('overview')

  const loadProduct = async () => {
    try {
      const [prodRes, docRes] = await Promise.all([
        api.get(`/products/${id}`),
        api.get(`/documents/product/${id}`),
      ])
      setProduct(prodRes.data)
      setDocuments(docRes.data)
    } catch {
      toast.error('Product not found')
      navigate('/dashboard')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadProduct() }, [id])

  const onDrop = useCallback(async (files) => {
    if (files.length === 0) return
    setUploading(true)
    try {
      for (const file of files) {
        const formData = new FormData()
        formData.append('product_id', id)
        formData.append('doc_type', uploadType)
        formData.append('file', file)
        await api.post('/documents/upload', formData)
      }
      toast.success(`${files.length} document(s) uploaded!`)
      await loadProduct()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }, [id, uploadType])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'], 'image/*': ['.png', '.jpg', '.jpeg', '.webp'], 'text/plain': ['.txt'] },
    maxSize: 10 * 1024 * 1024,
  })

  const deleteDoc = async (docId) => {
    try {
      await api.delete(`/documents/${docId}`)
      toast.success('Document removed')
      await loadProduct()
    } catch {
      toast.error('Failed to delete')
    }
  }

  const checkCoverage = async () => {
    if (!question.trim()) return
    setChecking(true)
    setCoverageResult(null)
    try {
      const { data } = await api.post('/agent/check-coverage', { product_id: id, question })
      setCoverageResult(data)
    } catch {
      toast.error('Coverage check failed')
    } finally {
      setChecking(false)
    }
  }

  if (loading || !product) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}>
          <Shield className="w-12 h-12 text-neon-blue" />
        </motion.div>
      </div>
    )
  }

  const st = statusConfig[product.warranty_status] || statusConfig.unknown
  const StIcon = st.icon
  const tabs = ['overview', 'documents', 'coverage', 'claim', 'health', 'maintenance', 'complaint', 'transfer', 'qr']

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 relative z-10">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        {/* Back + Header */}
        <button onClick={() => navigate('/dashboard')} className="flex items-center gap-2 text-slate-300 hover:text-white mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Dashboard
        </button>

        <div className="glass-card rounded-2xl p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-2xl font-bold text-white">{product.name}</h1>
                <div className={`${st.class} px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1.5`}>
                  <StIcon className="w-3.5 h-3.5" />
                  {st.label}
                </div>
              </div>
              <div className="flex flex-wrap gap-4 text-sm text-slate-300">
                {product.brand && <span>{product.brand} {product.model}</span>}
                {product.serial_number && <span className="flex items-center gap-1"><Hash className="w-3 h-3" />{product.serial_number}</span>}
                {product.purchase_date && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{format(new Date(product.purchase_date), 'dd MMM yyyy')}</span>}
                {product.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{product.location}</span>}
                {product.assigned_to && <span className="flex items-center gap-1"><User className="w-3 h-3" />{product.assigned_to}</span>}
              </div>
            </div>
            <div className="text-right flex flex-col items-end gap-2">
              {product.purchase_price > 0 && (
                <p className="text-2xl font-bold text-neon-purple">₹{product.purchase_price.toLocaleString()}</p>
              )}
              {product.days_left !== null && (
                <p className={`text-sm ${product.days_left < 0 ? 'text-neon-red' : product.days_left <= 30 ? 'text-neon-yellow' : 'text-neon-green'}`}>
                  {product.days_left < 0 ? 'Expired' : `${product.days_left} days left`}
                </p>
              )}
              <button
                onClick={() => navigate(`/ai-chat/${id}`)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-neon-purple to-neon-blue text-white text-sm font-medium hover:shadow-lg hover:shadow-neon-purple/20 transition-all"
              >
                <Brain className="w-4 h-4" /> AI Chat
              </button>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 glass rounded-xl p-1 overflow-x-auto scrollbar-hide">
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={`shrink-0 px-4 py-2.5 rounded-lg text-sm font-medium transition-all capitalize ${
                activeTab === t ? 'bg-neon-blue/20 text-neon-blue' : 'text-slate-300 hover:text-white'
              }`}
            >
              {t === 'qr' ? 'QR Code' : t}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <AnimatePresence mode="wait">
          {activeTab === 'overview' && (
            <motion.div key="overview" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="grid md:grid-cols-2 gap-6">
                {/* Warranties */}
                <div className="glass-card rounded-2xl p-6">
                  <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
                    <Shield className="w-5 h-5 text-neon-blue" /> Warranties
                  </h3>
                  {product.warranties.length === 0 ? (
                    <p className="text-slate-400 text-sm mb-3">No warranties added yet.</p>
                  ) : (
                    <div className="space-y-3 mb-3">
                      {product.warranties.map((w) => (
                        <div key={w.id} className="p-4 rounded-xl bg-white/[0.05] border border-white/10">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-medium text-white capitalize">{w.warranty_type} Warranty</span>
                            <span className={`text-xs px-2 py-0.5 rounded-full ${
                              w.status === 'active' ? 'status-active' : w.status === 'expiring' ? 'status-expiring' : 'status-expired'
                            }`}>
                              {w.days_left !== null ? (w.days_left < 0 ? 'Expired' : `${w.days_left}d left`) : 'Unknown'}
                            </span>
                          </div>
                          {w.provider && <p className="text-xs text-slate-300">Provider: {w.provider}</p>}
                          {w.end_date && <p className="text-xs text-slate-300">Expires: {format(new Date(w.end_date), 'dd MMM yyyy')}</p>}
                          {w.coverage_summary && <p className="text-xs text-slate-400 mt-1">Coverage: {w.coverage_summary}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                  <AddWarrantyForm productId={id} onAdded={loadProduct} />
                </div>

                {/* Quick Stats */}
                <div className="glass-card rounded-2xl p-6">
                  <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-neon-cyan" /> Quick Info
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center p-3 rounded-lg bg-white/[0.05]">
                      <span className="text-sm text-slate-300">Documents</span>
                      <span className="text-sm font-medium text-white">{documents.length}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 rounded-lg bg-white/[0.05]">
                      <span className="text-sm text-slate-300">Category</span>
                      <span className="text-sm font-medium text-white">{product.category}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 rounded-lg bg-white/[0.05]">
                      <span className="text-sm text-slate-300">Seller</span>
                      <span className="text-sm font-medium text-white">{product.seller || 'Not specified'}</span>
                    </div>
                    {product.notes && (
                      <div className="p-3 rounded-lg bg-white/[0.05]">
                        <span className="text-xs text-slate-400">Notes</span>
                        <p className="text-sm text-slate-300 mt-1">{product.notes}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'documents' && (
            <motion.div key="documents" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {/* Upload Zone */}
              <div className="glass-card rounded-2xl p-6 mb-6">
                <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
                  <Upload className="w-5 h-5 text-neon-blue" /> Upload Document
                </h3>
                <div className="flex flex-wrap gap-2 mb-4">
                  {docTypes.map((dt) => (
                    <button
                      key={dt.value}
                      onClick={() => setUploadType(dt.value)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        uploadType === dt.value
                          ? 'bg-neon-blue/20 text-neon-blue border border-neon-blue/30'
                          : 'bg-white/5 text-slate-300 border border-white/10'
                      }`}
                    >
                      {dt.label}
                    </button>
                  ))}
                </div>
                <div
                  {...getRootProps()}
                  className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                    isDragActive ? 'border-neon-blue bg-neon-blue/5' : 'border-white/10 hover:border-neon-blue/30'
                  } ${uploading ? 'opacity-50 pointer-events-none' : ''}`}
                >
                  <input {...getInputProps()} />
                  <Upload className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                  <p className="text-slate-300">
                    {uploading ? 'Uploading...' : isDragActive ? 'Drop files here' : 'Drag & drop or click to upload'}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">PDF, PNG, JPG, TXT — max 10MB</p>
                </div>
              </div>

              {/* Document List */}
              <div className="space-y-3">
                {documents.length === 0 ? (
                  <div className="text-center py-12 text-slate-400">
                    <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>No documents yet. Upload your first bill or warranty card.</p>
                  </div>
                ) : (
                  documents.map((doc, i) => (
                    <motion.div
                      key={doc.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="glass-card rounded-xl p-4 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-neon-blue/10 flex items-center justify-center">
                          <FileText className="w-5 h-5 text-neon-blue" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-white">{doc.file_name}</p>
                          <div className="flex items-center gap-3 text-xs text-slate-400">
                            <span className="capitalize">{doc.doc_type.replace(/_/g, ' ')}</span>
                            <span>Freshness: {doc.freshness_score}%</span>
                            <span>{format(new Date(doc.uploaded_at), 'dd MMM yyyy')}</span>
                          </div>
                        </div>
                      </div>
                      <button onClick={() => deleteDoc(doc.id)} className="p-2 rounded-lg text-slate-400 hover:text-neon-red hover:bg-red-500/10 transition-all">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </motion.div>
                  ))
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'coverage' && (
            <motion.div key="coverage" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="glass-card rounded-2xl p-6 mb-6">
                <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-neon-purple" /> Ask Coverage Question
                </h3>
                <p className="text-sm text-slate-300 mb-4">
                  Describe your issue and the AI agent will check your warranty documents for coverage.
                </p>
                <div className="flex gap-3">
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && checkCoverage()}
                    placeholder="e.g., Screen cracked after a fall, is it covered?"
                    className="flex-1 px-4 py-3 rounded-xl bg-vault-800 border border-white/10 text-white placeholder-slate-500 focus:border-neon-purple focus:outline-none transition-all"
                  />
                  <button
                    onClick={checkCoverage}
                    disabled={checking || !question.trim()}
                    className="px-6 py-3 rounded-xl bg-gradient-to-r from-neon-purple to-neon-blue text-white font-medium flex items-center gap-2 hover:shadow-lg transition-all disabled:opacity-50"
                  >
                    {checking ? (
                      <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                        <Shield className="w-5 h-5" />
                      </motion.div>
                    ) : (
                      <Send className="w-5 h-5" />
                    )}
                  </button>
                </div>

                {/* Quick Questions */}
                <div className="flex flex-wrap gap-2 mt-3">
                  {['Is screen damage covered?', 'Is battery replacement covered?', 'Is water damage covered?', 'What exclusions apply?'].map((q) => (
                    <button
                      key={q}
                      onClick={() => { setQuestion(q); }}
                      className="px-3 py-1 rounded-lg bg-white/5 text-xs text-slate-300 hover:text-white hover:bg-white/10 transition-all"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Coverage Result */}
              {coverageResult && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                  <div className="glass-card rounded-2xl p-6">
                    <div className="flex items-center gap-3 mb-4">
                      {coverageResult.coverage_result === 'likely_covered' ? (
                        <CheckCircle2 className="w-8 h-8 text-neon-green" />
                      ) : coverageResult.coverage_result === 'not_covered' ? (
                        <XCircle className="w-8 h-8 text-neon-red" />
                      ) : (
                        <HelpCircle className="w-8 h-8 text-neon-yellow" />
                      )}
                      <div>
                        <h4 className="font-semibold text-white capitalize">
                          {coverageResult.coverage_result.replace(/_/g, ' ')}
                        </h4>
                        <p className="text-sm text-slate-300">{coverageResult.coverage_details}</p>
                      </div>
                    </div>

                    {coverageResult.exclusion_flags?.length > 0 && (
                      <div className="mt-4 p-4 rounded-xl bg-neon-yellow/5 border border-neon-yellow/20">
                        <h5 className="text-sm font-medium text-neon-yellow mb-2 flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4" /> Exclusion Flags
                        </h5>
                        <ul className="space-y-1">
                          {coverageResult.exclusion_flags.map((f, i) => (
                            <li key={i} className="text-xs text-slate-300 flex items-start gap-2">
                              <span className="text-neon-yellow mt-0.5">•</span> {f}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {coverageResult.missing_documents?.length > 0 && (
                      <div className="mt-4 p-4 rounded-xl bg-neon-red/5 border border-neon-red/20">
                        <h5 className="text-sm font-medium text-neon-red mb-2">Missing Documents</h5>
                        <ul className="space-y-1">
                          {coverageResult.missing_documents.map((d, i) => (
                            <li key={i} className="text-xs text-slate-300 capitalize">{d.replace(/_/g, ' ')}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {coverageResult.next_steps?.length > 0 && (
                      <div className="mt-4">
                        <h5 className="text-sm font-medium text-slate-300 mb-2">Next Steps</h5>
                        <ul className="space-y-2">
                          {coverageResult.next_steps.map((s, i) => (
                            <li key={i} className="text-sm text-slate-300 flex items-start gap-2">
                              <ChevronRight className="w-4 h-4 text-neon-blue shrink-0 mt-0.5" /> {s}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Warranty DNA */}
                  {coverageResult.warranty_dna && (
                    <div className="glass-card rounded-2xl p-6">
                      <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-neon-cyan" /> Warranty DNA
                      </h3>
                      <p className="text-xs text-slate-400 mb-4">Coverage strength across different damage types</p>
                      <WarrantyDNA dna={coverageResult.warranty_dna} />
                    </div>
                  )}

                  {/* Readiness Score */}
                  <div className="glass-card rounded-2xl p-6 text-center">
                    <h3 className="font-semibold text-white mb-4">Claim Readiness</h3>
                    <ReadinessRing score={coverageResult.readiness_score} />
                    <p className="text-sm text-slate-300 mt-3">
                      {coverageResult.readiness_score >= 70 ? 'Your claim pack is strong. You are ready to proceed.' :
                       coverageResult.readiness_score >= 40 ? 'Some documents or info missing. Improve your readiness.' :
                       'Low readiness. Upload required documents and verify warranty details.'}
                    </p>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}

          {activeTab === 'claim' && (
            <motion.div key="claim" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <ClaimTab productId={id} />
            </motion.div>
          )}

          {activeTab === 'health' && (
            <motion.div key="health" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <HealthTab productId={id} />
            </motion.div>
          )}

          {activeTab === 'transfer' && (
            <motion.div key="transfer" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <TransferTab productId={id} productName={product.name} />
            </motion.div>
          )}

          {activeTab === 'complaint' && (
            <motion.div key="complaint" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <ComplaintTab productId={id} productName={product.name} />
            </motion.div>
          )}

          {activeTab === 'maintenance' && (
            <motion.div key="maintenance" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <MaintenanceTab productId={id} category={product.category} />
            </motion.div>
          )}

          {activeTab === 'qr' && (
            <motion.div key="qr" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <QRTab productId={id} product={product} />
            </motion.div>
          )}

        </AnimatePresence>
      </motion.div>
    </div>
  )
}

function ClaimTab({ productId }) {
  const [issue, setIssue] = useState('')
  const [category, setCategory] = useState('general')
  const [loading, setLoading] = useState(false)
  const [claim, setClaim] = useState(null)

  const categories = ['general', 'screen', 'battery', 'charging', 'software', 'hardware', 'cooling', 'noise', 'leakage', 'electrical']

  const submitClaim = async () => {
    if (!issue.trim()) return
    setLoading(true)
    try {
      const { data } = await api.post('/agent/claim', {
        product_id: productId,
        issue_description: issue,
        issue_category: category,
      })
      setClaim(data)
      toast.success('Claim analyzed!')
    } catch {
      toast.error('Analysis failed')
    } finally {
      setLoading(false)
    }
  }

  const analysis = claim ? (() => { try { return JSON.parse(claim.agent_analysis) } catch { return {} } })() : null
  const missing = claim ? (() => { try { return JSON.parse(claim.missing_documents) } catch { return [] } })() : []

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-2xl p-6">
        <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
          <Wrench className="w-5 h-5 text-neon-yellow" /> Start Warranty Claim
        </h3>

        <div className="mb-4">
          <label className="block text-sm text-slate-300 mb-2">Issue Category</label>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-all ${
                  category === c ? 'bg-neon-yellow/20 text-neon-yellow border border-neon-yellow/30' : 'bg-white/5 text-slate-300 border border-white/10'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-4">
          <label className="block text-sm text-slate-300 mb-2">Describe the problem</label>
          <textarea
            value={issue}
            onChange={(e) => setIssue(e.target.value)}
            rows={4}
            className="w-full px-4 py-3 rounded-xl bg-vault-800 border border-white/10 text-white placeholder-slate-500 focus:border-neon-yellow focus:outline-none transition-all"
            placeholder="e.g., The washing machine is making a loud grinding noise during the spin cycle. Started 2 days ago."
          />
        </div>

        <button
          onClick={submitClaim}
          disabled={loading || !issue.trim()}
          className="px-6 py-3 rounded-xl bg-gradient-to-r from-neon-yellow to-neon-red text-white font-medium flex items-center gap-2 hover:shadow-lg transition-all disabled:opacity-50"
        >
          {loading ? 'Analyzing...' : 'Analyze & Create Claim'}
          <Sparkles className="w-5 h-5" />
        </button>
      </div>

      {claim && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="glass-card rounded-2xl p-6 text-center">
              <ReadinessRing score={claim.readiness_score} />
            </div>
            <div className="glass-card rounded-2xl p-6 space-y-3">
              <div className="flex items-center gap-2">
                {claim.coverage_result === 'likely_covered' ? <CheckCircle2 className="w-5 h-5 text-neon-green" /> :
                 claim.coverage_result === 'not_covered' ? <XCircle className="w-5 h-5 text-neon-red" /> :
                 <HelpCircle className="w-5 h-5 text-neon-yellow" />}
                <span className="font-medium text-white capitalize">{claim.coverage_result.replace(/_/g, ' ')}</span>
              </div>
              <p className="text-sm text-slate-300">{claim.coverage_details}</p>
              {claim.repair_estimate > 0 && (
                <div className="flex items-center gap-2 text-sm">
                  <TrendingDown className="w-4 h-4 text-neon-purple" />
                  <span className="text-slate-300">Est. repair: <span className="text-white font-medium">₹{claim.repair_estimate.toLocaleString()}</span></span>
                </div>
              )}
              {analysis?.cost_of_delay && (
                <div className="flex items-center gap-2 text-sm">
                  <Clock className="w-4 h-4 text-neon-yellow" />
                  <span className="text-slate-300">{analysis.cost_of_delay}</span>
                </div>
              )}
            </div>
          </div>

          {missing.length > 0 && (
            <div className="glass-card rounded-2xl p-6">
              <h4 className="font-medium text-neon-red mb-3">Missing Documents</h4>
              <ul className="space-y-2">
                {missing.map((d, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-slate-300">
                    <XCircle className="w-4 h-4 text-neon-red" />
                    <span className="capitalize">{d.replace(/_/g, ' ')}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {claim.service_draft && (
            <div className="glass-card rounded-2xl p-6">
              <h4 className="font-medium text-white mb-3 flex items-center gap-2">
                <FileText className="w-5 h-5 text-neon-blue" /> Service Request Draft
              </h4>
              <pre className="whitespace-pre-wrap text-sm text-slate-300 bg-vault-800 rounded-xl p-4 font-mono leading-relaxed">
                {claim.service_draft}
              </pre>
              <button
                onClick={() => { navigator.clipboard.writeText(claim.service_draft); toast.success('Copied!') }}
                className="mt-3 px-4 py-2 rounded-lg bg-neon-blue/15 text-neon-blue text-sm font-medium hover:bg-neon-blue/25 transition-all"
              >
                Copy to Clipboard
              </button>
            </div>
          )}

          {analysis?.next_steps?.length > 0 && (
            <div className="glass-card rounded-2xl p-6">
              <h4 className="font-medium text-white mb-3">Recommended Next Steps</h4>
              <ul className="space-y-2">
                {analysis.next_steps.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                    <ChevronRight className="w-4 h-4 text-neon-blue shrink-0 mt-0.5" /> {s}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </motion.div>
      )}
    </div>
  )
}

function AddWarrantyForm({ productId, onAdded }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    warranty_type: 'manufacturer',
    provider: '',
    start_date: '',
    end_date: '',
    coverage_summary: '',
  })

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    if (!form.end_date) { toast.error('End date is required'); return }
    setLoading(true)
    try {
      await api.post('/documents/warranty', {
        product_id: parseInt(productId),
        ...form,
        start_date: form.start_date || null,
      })
      toast.success('Warranty added!')
      setOpen(false)
      setForm({ warranty_type: 'manufacturer', provider: '', start_date: '', end_date: '', coverage_summary: '' })
      onAdded()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to add warranty')
    } finally {
      setLoading(false)
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 text-sm text-neon-blue hover:text-neon-cyan transition-colors"
      >
        <PlusCircle className="w-4 h-4" /> Add warranty manually
      </button>
    )
  }

  return (
    <motion.form
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      onSubmit={submit}
      className="p-4 rounded-xl bg-white/[0.05] border border-white/10 space-y-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-white">Add Warranty</span>
        <button type="button" onClick={() => setOpen(false)} className="text-slate-400 hover:text-white text-xs">Cancel</button>
      </div>

      <div className="flex flex-wrap gap-2">
        {['manufacturer', 'extended', 'seller', 'insurance'].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => set('warranty_type', t)}
            className={`px-3 py-1 rounded-lg text-xs capitalize transition-all ${
              form.warranty_type === t
                ? 'bg-neon-blue/20 text-neon-blue border border-neon-blue/30'
                : 'bg-white/5 text-slate-300 border border-white/10'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <input
        type="text"
        value={form.provider}
        onChange={(e) => set('provider', e.target.value)}
        placeholder="Provider (e.g., Samsung, Flipkart)"
        className="w-full px-3 py-2 rounded-lg bg-vault-800 border border-white/10 text-white text-sm placeholder-slate-500 focus:border-neon-blue focus:outline-none"
      />

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Start Date</label>
          <input
            type="date"
            value={form.start_date}
            onChange={(e) => set('start_date', e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-vault-800 border border-white/10 text-white text-sm focus:border-neon-blue focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">End Date *</label>
          <input
            type="date"
            value={form.end_date}
            onChange={(e) => set('end_date', e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-vault-800 border border-white/10 text-white text-sm focus:border-neon-blue focus:outline-none"
            required
          />
        </div>
      </div>

      <input
        type="text"
        value={form.coverage_summary}
        onChange={(e) => set('coverage_summary', e.target.value)}
        placeholder="Coverage summary (e.g., covers manufacturing defects)"
        className="w-full px-3 py-2 rounded-lg bg-vault-800 border border-white/10 text-white text-sm placeholder-slate-500 focus:border-neon-blue focus:outline-none"
      />

      <button
        type="submit"
        disabled={loading}
        className="w-full py-2 rounded-lg bg-neon-blue/20 text-neon-blue text-sm font-medium hover:bg-neon-blue/30 transition-all disabled:opacity-50"
      >
        {loading ? 'Adding...' : 'Save Warranty'}
      </button>
    </motion.form>
  )
}

function QRTab({ productId, product }) {
  const [qr, setQr] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get(`/products/${productId}/qr`)
      .then(({ data }) => setQr(data))
      .catch(() => toast.error('Failed to generate QR'))
      .finally(() => setLoading(false))
  }, [productId])

  const downloadQR = () => {
    if (!qr?.qr_base64) return
    const a = document.createElement('a')
    a.href = qr.qr_base64
    a.download = `${product.name.replace(/\s+/g, '_')}_warranty_qr.png`
    a.click()
    toast.success('QR downloaded!')
  }

  if (loading) return <div className="flex justify-center py-12"><motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}><Shield className="w-8 h-8 text-neon-blue" /></motion.div></div>

  return (
    <div className="glass-card rounded-2xl p-8 text-center">
      <div className="flex items-center justify-center gap-2 mb-6">
        <QrCode className="w-6 h-6 text-neon-cyan" />
        <h3 className="text-xl font-semibold text-white">Warranty QR Card</h3>
      </div>
      <p className="text-sm text-slate-300 mb-6">Scan this QR code to instantly view warranty details for this product</p>
      {qr?.qr_base64 && (
        <div className="inline-block p-4 rounded-2xl bg-vault-800 border border-white/10 mb-6">
          <img src={qr.qr_base64} alt="Warranty QR Code" className="w-64 h-64 mx-auto" />
        </div>
      )}
      <div className="flex justify-center gap-3">
        <button onClick={downloadQR} className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-neon-blue to-neon-cyan text-white font-medium hover:shadow-lg hover:shadow-neon-blue/30 transition-all">
          <Download className="w-4 h-4" /> Download QR
        </button>
        <button onClick={() => { navigator.clipboard.writeText(qr?.qr_data || ''); toast.success('Data copied!') }} className="flex items-center gap-2 px-6 py-3 rounded-xl bg-white/5 text-slate-300 font-medium hover:bg-white/10 transition-all">
          <Copy className="w-4 h-4" /> Copy Data
        </button>
      </div>
    </div>
  )
}

function MaintenanceTab({ productId, category }) {
  const [schedules, setSchedules] = useState([])
  const [suggestions, setSuggestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ task_name: '', frequency_days: 90, notes: '' })
  const [adding, setAdding] = useState(false)

  const load = async () => {
    try {
      const [schedRes, sugRes] = await Promise.all([
        api.get(`/maintenance/product/${productId}`),
        api.get(`/maintenance/suggestions/${category}`),
      ])
      setSchedules(schedRes.data)
      setSuggestions(sugRes.data)
    } catch {} finally { setLoading(false) }
  }

  useEffect(() => { load() }, [productId])

  const addSchedule = async (taskName, freq, notes) => {
    setAdding(true)
    try {
      await api.post('/maintenance/', { product_id: productId, task_name: taskName || form.task_name, frequency_days: freq || form.frequency_days, notes: notes || form.notes })
      toast.success('Maintenance scheduled!')
      setForm({ task_name: '', frequency_days: 90, notes: '' })
      await load()
    } catch { toast.error('Failed to add') } finally { setAdding(false) }
  }

  const markDone = async (id) => {
    try {
      await api.post(`/maintenance/${id}/done`)
      toast.success('Marked as done!')
      await load()
    } catch { toast.error('Failed') }
  }

  const deleteSchedule = async (id) => {
    try {
      await api.delete(`/maintenance/${id}`)
      toast.success('Removed')
      await load()
    } catch { toast.error('Failed') }
  }

  if (loading) return <div className="flex justify-center py-12"><motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}><Shield className="w-8 h-8 text-neon-blue" /></motion.div></div>

  return (
    <div className="space-y-6">
      {/* Existing schedules */}
      {schedules.length > 0 && (
        <div className="glass-card rounded-2xl p-6">
          <h3 className="font-semibold text-white mb-4 flex items-center gap-2"><WrenchIcon className="w-5 h-5 text-neon-yellow" /> Scheduled Maintenance</h3>
          <div className="space-y-3">
            {schedules.map((s) => (
              <div key={s.id} className={`p-4 rounded-xl border ${s.overdue ? 'bg-red-500/5 border-red-500/20' : 'bg-white/[0.05] border-white/10'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-white">{s.task_name}</span>
                  <div className="flex items-center gap-2">
                    {s.overdue && <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/20 text-red-400">Overdue</span>}
                    <button onClick={() => markDone(s.id)} className="p-1.5 rounded-lg text-neon-green hover:bg-green-500/10 transition-all" title="Mark done"><Check className="w-4 h-4" /></button>
                    <button onClick={() => deleteSchedule(s.id)} className="p-1.5 rounded-lg text-slate-400 hover:text-neon-red hover:bg-red-500/10 transition-all"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
                <div className="flex gap-4 text-xs text-slate-300">
                  <span>Every {s.frequency_days} days</span>
                  {s.next_due && <span>Next: {s.next_due}</span>}
                  {s.last_done && <span>Last: {s.last_done}</span>}
                </div>
                {s.notes && <p className="text-xs text-slate-400 mt-1">{s.notes}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <div className="glass-card rounded-2xl p-6">
          <h3 className="font-semibold text-white mb-2 flex items-center gap-2"><Sparkles className="w-5 h-5 text-neon-cyan" /> Suggested for {category}</h3>
          <p className="text-xs text-slate-400 mb-4">Click to auto-add</p>
          <div className="space-y-2">
            {suggestions.map((s, i) => (
              <button key={i} onClick={() => addSchedule(s.task, s.frequency_days, s.notes)} className="w-full text-left p-3 rounded-xl bg-white/[0.05] border border-white/10 hover:border-neon-cyan/30 transition-all group">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-white group-hover:text-neon-cyan transition-colors">{s.task}</span>
                  <span className="text-xs text-slate-400">Every {s.frequency_days}d</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{s.notes}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Manual add */}
      <div className="glass-card rounded-2xl p-6">
        <h3 className="font-semibold text-white mb-4 flex items-center gap-2"><Plus className="w-5 h-5 text-neon-blue" /> Add Custom Task</h3>
        <div className="grid sm:grid-cols-3 gap-3 mb-4">
          <input type="text" placeholder="Task name" value={form.task_name} onChange={e => setForm(f => ({ ...f, task_name: e.target.value }))} className="px-3 py-2 rounded-lg bg-vault-800 border border-white/10 text-white text-sm focus:border-neon-blue focus:outline-none" />
          <input type="number" placeholder="Frequency (days)" value={form.frequency_days} onChange={e => setForm(f => ({ ...f, frequency_days: Number(e.target.value) }))} className="px-3 py-2 rounded-lg bg-vault-800 border border-white/10 text-white text-sm focus:border-neon-blue focus:outline-none" />
          <input type="text" placeholder="Notes" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} className="px-3 py-2 rounded-lg bg-vault-800 border border-white/10 text-white text-sm focus:border-neon-blue focus:outline-none" />
        </div>
        <button onClick={() => addSchedule()} disabled={adding || !form.task_name} className="px-6 py-2 rounded-lg bg-neon-blue/20 text-neon-blue text-sm font-medium hover:bg-neon-blue/30 transition-all disabled:opacity-50">{adding ? 'Adding...' : 'Add Schedule'}</button>
      </div>
    </div>
  )
}

function HealthTab({ productId }) {
  const [health, setHealth] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get(`/products/${productId}/health`)
      .then(({ data }) => setHealth(data))
      .catch(() => toast.error('Failed to load health score'))
      .finally(() => setLoading(false))
  }, [productId])

  if (loading) return <div className="flex justify-center py-12"><motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}><Shield className="w-8 h-8 text-neon-blue" /></motion.div></div>
  if (!health) return null

  const gradeColors = { 'A+': 'text-neon-green', A: 'text-neon-green', B: 'text-neon-blue', C: 'text-neon-yellow', D: 'text-neon-red', F: 'text-neon-red' }
  const circumference = 2 * Math.PI * 60
  const offset = circumference - (health.total_score / 100) * circumference
  const color = health.total_score >= 70 ? '#10b981' : health.total_score >= 40 ? '#f59e0b' : '#ef4444'

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-2xl p-8 text-center">
        <h3 className="text-xl font-semibold text-white mb-6 flex items-center justify-center gap-2">
          <HeartPulse className="w-6 h-6 text-neon-green" /> Product Health Score
        </h3>
        <div className="relative w-44 h-44 mx-auto mb-4">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 160 160">
            <circle cx="80" cy="80" r="60" strokeWidth="10" stroke="rgba(255,255,255,0.05)" fill="none" />
            <motion.circle cx="80" cy="80" r="60" strokeWidth="10" fill="none" stroke={color} strokeLinecap="round" strokeDasharray={circumference}
              initial={{ strokeDashoffset: circumference }} animate={{ strokeDashoffset: offset }} transition={{ duration: 1.5, ease: 'easeOut' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-4xl font-bold text-white">{health.total_score}</span>
            <span className={`text-lg font-bold ${gradeColors[health.grade] || 'text-slate-300'}`}>Grade {health.grade}</span>
          </div>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Object.entries(health.breakdown).map(([key, item]) => (
          <div key={key} className="glass-card rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-white capitalize">{key}</span>
              <span className={`text-sm font-bold ${item.score >= 15 ? 'text-neon-green' : item.score >= 8 ? 'text-neon-yellow' : 'text-neon-red'}`}>{item.score}</span>
            </div>
            <p className="text-xs text-slate-300 mb-2">{item.label}</p>
            <div className="h-1.5 rounded-full bg-white/[0.05] overflow-hidden">
              <motion.div initial={{ width: 0 }} animate={{ width: `${(item.score / (key === 'warranty' ? 30 : key === 'documents' ? 25 : key === 'maintenance' ? 20 : key === 'age' ? 15 : 10)) * 100}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className={`h-full rounded-full ${item.score >= 15 ? 'bg-neon-green' : item.score >= 8 ? 'bg-neon-yellow' : 'bg-neon-red'}`} />
            </div>
            <p className="text-[10px] text-slate-400 mt-1">{item.detail}</p>
          </div>
        ))}
      </div>

      {health.tips.length > 0 && (
        <div className="glass-card rounded-2xl p-6">
          <h4 className="font-medium text-white mb-3 flex items-center gap-2"><Sparkles className="w-4 h-4 text-neon-cyan" /> Improvement Tips</h4>
          <ul className="space-y-2">
            {health.tips.map((tip, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                <ChevronRight className="w-4 h-4 text-neon-blue shrink-0 mt-0.5" /> {tip}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function TransferTab({ productId, productName }) {
  const [code, setCode] = useState(null)
  const [claimCode, setClaimCode] = useState('')
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [activeTransfers, setActiveTransfers] = useState([])

  useEffect(() => {
    api.get('/transfer/active').then(({ data }) => setActiveTransfers(data)).catch(() => {})
  }, [])

  const generate = async () => {
    setLoading(true)
    try {
      const { data } = await api.post('/transfer/generate', { product_id: productId })
      setCode(data)
      toast.success('Transfer code generated!')
      api.get('/transfer/active').then(({ data }) => setActiveTransfers(data))
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed') } finally { setLoading(false) }
  }

  const previewTransfer = async () => {
    if (!claimCode.trim()) return
    try {
      const { data } = await api.get(`/transfer/preview/${claimCode}`)
      setPreview(data)
    } catch (err) { toast.error(err.response?.data?.detail || 'Invalid code') }
  }

  const claimProduct = async () => {
    setLoading(true)
    try {
      const { data } = await api.post('/transfer/claim', { code: claimCode })
      toast.success(data.message)
      setPreview(null)
      setClaimCode('')
    } catch (err) { toast.error(err.response?.data?.detail || 'Claim failed') } finally { setLoading(false) }
  }

  return (
    <div className="space-y-6">
      {/* Generate transfer */}
      <div className="glass-card rounded-2xl p-6">
        <h3 className="font-semibold text-white mb-2 flex items-center gap-2">
          <ArrowRightLeft className="w-5 h-5 text-neon-purple" /> Transfer Ownership
        </h3>
        <p className="text-sm text-slate-300 mb-4">Generate a transfer code to send this product (with its warranty and documents) to another OwnIt user.</p>
        <button onClick={generate} disabled={loading} className="px-6 py-3 rounded-xl bg-gradient-to-r from-neon-purple to-neon-blue text-white font-medium hover:shadow-lg transition-all disabled:opacity-50">
          {loading ? 'Generating...' : `Generate Transfer Code for "${productName}"`}
        </button>

        {code && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-4 p-4 rounded-xl bg-neon-purple/10 border border-neon-purple/20">
            <p className="text-sm text-slate-300 mb-2">Share this code with the recipient:</p>
            <div className="flex items-center gap-3">
              <span className="text-3xl font-mono font-bold text-neon-purple tracking-widest">{code.code}</span>
              <button onClick={() => { navigator.clipboard.writeText(code.code); toast.success('Code copied!') }} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-all">
                <Copy className="w-4 h-4 text-slate-300" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mt-2">Expires in {code.expires_in_hours} hours</p>
          </motion.div>
        )}
      </div>

      {/* Active transfers */}
      {activeTransfers.length > 0 && (
        <div className="glass-card rounded-2xl p-6">
          <h4 className="font-medium text-white mb-3">Active Transfers</h4>
          <div className="space-y-2">
            {activeTransfers.map((t) => (
              <div key={t.code} className="flex items-center justify-between p-3 rounded-xl bg-white/[0.05] border border-white/10">
                <div>
                  <span className="text-sm font-medium text-white">{t.product_name}</span>
                  <span className="text-xs text-slate-400 ml-3 font-mono">{t.code}</span>
                </div>
                <span className="text-xs text-slate-300">Expires: {new Date(t.expires_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Claim product */}
      <div className="glass-card rounded-2xl p-6">
        <h3 className="font-semibold text-white mb-2 flex items-center gap-2">
          <Download className="w-5 h-5 text-neon-green" /> Claim a Product
        </h3>
        <p className="text-sm text-slate-300 mb-4">Enter a transfer code to receive a product into your vault.</p>
        <div className="flex gap-3">
          <input type="text" value={claimCode} onChange={(e) => setClaimCode(e.target.value.toUpperCase())} placeholder="Enter transfer code" className="flex-1 px-4 py-3 rounded-xl bg-vault-800 border border-white/10 text-white font-mono text-lg tracking-widest placeholder-slate-500 focus:border-neon-green focus:outline-none" />
          <button onClick={previewTransfer} className="px-6 py-3 rounded-xl bg-neon-green/20 text-neon-green font-medium hover:bg-neon-green/30 transition-all">Preview</button>
        </div>

        {preview && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 p-4 rounded-xl bg-neon-green/5 border border-neon-green/20">
            <p className="text-sm text-white font-medium">{preview.product_name}</p>
            <p className="text-xs text-slate-300">{preview.brand} {preview.model} — {preview.category}</p>
            <p className="text-xs text-slate-400 mt-1">From: {preview.sender_name}</p>
            <button onClick={claimProduct} disabled={loading} className="mt-3 px-6 py-2 rounded-xl bg-gradient-to-r from-neon-green to-neon-cyan text-white font-medium hover:shadow-lg transition-all disabled:opacity-50">
              {loading ? 'Claiming...' : 'Accept & Add to My Vault'}
            </button>
          </motion.div>
        )}
      </div>
    </div>
  )
}

function ComplaintTab({ productId, productName }) {
  const [issue, setIssue] = useState('')
  const [tone, setTone] = useState('formal')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)

  const draft = async () => {
    if (!issue.trim()) return
    setLoading(true)
    try {
      const { data } = await api.post('/complaint/draft', { product_id: productId, issue, tone })
      setResult(data)
      toast.success('Complaint letter drafted!')
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed to draft') } finally { setLoading(false) }
  }

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-2xl p-6">
        <h3 className="font-semibold text-white mb-2 flex items-center gap-2">
          <FileWarning className="w-5 h-5 text-neon-red" /> AI Complaint Drafter
        </h3>
        <p className="text-sm text-slate-300 mb-4">Describe your issue and AI will draft a formal complaint letter citing your warranty, consumer rights, and product details.</p>

        <div className="mb-4">
          <label className="block text-sm text-slate-300 mb-2">Tone</label>
          <div className="flex gap-2">
            {['formal', 'firm', 'escalation'].map((t) => (
              <button key={t} onClick={() => setTone(t)} className={`px-4 py-2 rounded-lg text-xs font-medium capitalize transition-all ${
                tone === t ? 'bg-neon-red/20 text-neon-red border border-neon-red/30' : 'bg-white/5 text-slate-300 border border-white/10'
              }`}>{t}</button>
            ))}
          </div>
        </div>

        <textarea value={issue} onChange={(e) => setIssue(e.target.value)} rows={4}
          className="w-full px-4 py-3 rounded-xl bg-vault-800 border border-white/10 text-white placeholder-slate-500 focus:border-neon-red focus:outline-none transition-all mb-4"
          placeholder="e.g., My phone screen started flickering after 3 months. The service center is refusing warranty repair claiming physical damage, but there is no damage."
        />

        <button onClick={draft} disabled={loading || !issue.trim()} className="px-6 py-3 rounded-xl bg-gradient-to-r from-neon-red to-neon-yellow text-white font-medium flex items-center gap-2 hover:shadow-lg transition-all disabled:opacity-50">
          {loading ? (
            <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}><Sparkles className="w-5 h-5" /></motion.div>
          ) : (
            <><FileWarning className="w-5 h-5" /> Draft Complaint Letter</>
          )}
        </button>
      </div>

      {result && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-medium text-white flex items-center gap-2"><Clipboard className="w-5 h-5 text-neon-blue" /> Your Complaint Letter</h4>
            <div className="flex gap-2">
              <button onClick={() => { navigator.clipboard.writeText(result.letter); toast.success('Copied!') }} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-neon-blue/15 text-neon-blue text-sm font-medium hover:bg-neon-blue/25 transition-all">
                <Copy className="w-4 h-4" /> Copy
              </button>
            </div>
          </div>
          <pre className="whitespace-pre-wrap text-sm text-slate-300 bg-vault-800 rounded-xl p-5 font-mono leading-relaxed max-h-[500px] overflow-y-auto">{result.letter}</pre>
          {result.tip && <p className="text-xs text-neon-cyan mt-4 p-3 rounded-lg bg-neon-cyan/5 border border-neon-cyan/10">{result.tip}</p>}
        </motion.div>
      )}
    </div>
  )
}

