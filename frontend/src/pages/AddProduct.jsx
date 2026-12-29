import { useState, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Camera, Upload, FileText, Sparkles, ArrowRight, ArrowLeft, Check,
  X, Image, File, Zap, AlertCircle, CheckCircle2, Loader2, Package
} from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../services/api'

const categories = [
  { value: 'Mobile', emoji: '📱' },
  { value: 'Laptop', emoji: '💻' },
  { value: 'TV', emoji: '📺' },
  { value: 'AC', emoji: '❄️' },
  { value: 'Refrigerator', emoji: '🧊' },
  { value: 'Washing Machine', emoji: '🫧' },
  { value: 'Kitchen', emoji: '🍳' },
  { value: 'Electronics', emoji: '🔌' },
  { value: 'Appliances', emoji: '🏠' },
  { value: 'Furniture', emoji: '🪑' },
]

function FilePreview({ file, onRemove }) {
  const isImage = file.type.startsWith('image/')
  const isPDF = file.type === 'application/pdf'
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      className="relative group"
    >
      <div className="w-24 h-24 rounded-xl border border-white/10 bg-vault-800 flex flex-col items-center justify-center overflow-hidden">
        {isImage ? (
          <img src={URL.createObjectURL(file)} alt="" className="w-full h-full object-cover" />
        ) : (
          <>
            {isPDF ? <FileText className="w-8 h-8 text-neon-blue mb-1" /> : <File className="w-8 h-8 text-slate-300 mb-1" />}
            <span className="text-[9px] text-slate-400 px-1 truncate max-w-full">{file.name.slice(-12)}</span>
          </>
        )}
      </div>
      <button
        onClick={() => onRemove(file)}
        className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <X className="w-3 h-3" />
      </button>
    </motion.div>
  )
}

function ScanResult({ result }) {
  const statusIcon = result.status === 'processed'
    ? <CheckCircle2 className="w-4 h-4 text-neon-green" />
    : <AlertCircle className="w-4 h-4 text-amber-400" />

  const typeLabels = { warranty_card: 'Warranty Card', invoice: 'Receipt/Invoice', manual: 'Manual', unknown: 'Document' }

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      className="flex items-center gap-3 py-2 px-3 rounded-lg bg-white/[0.05]"
    >
      {statusIcon}
      <div className="flex-1 min-w-0">
        <p className="text-xs text-white truncate">{result.name}</p>
        <p className="text-[10px] text-slate-400">
          {result.status === 'processed'
            ? `${typeLabels[result.type_detected] || 'Document'} · ${result.fields_found.length} fields found${result.page_count > 0 ? ` · ${result.page_count} pages` : ''}`
            : result.reason
          }
        </p>
      </div>
    </motion.div>
  )
}

export default function AddProduct() {
  const navigate = useNavigate()
  const fileInputRef = useRef(null)
  const [mode, setMode] = useState('snap') // 'snap' or 'manual'
  const [files, setFiles] = useState([])
  const [scanning, setScanning] = useState(false)
  const [scanResults, setScanResults] = useState(null)
  const [saving, setSaving] = useState(false)
  const [dragOver, setDragOver] = useState(false)

  const [form, setForm] = useState({
    name: '', brand: '', model: '', category: 'Electronics',
    serial_number: '', purchase_date: '', purchase_price: '',
    seller: '', location: 'Home', assigned_to: '', notes: '',
  })

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const addFiles = useCallback((newFiles) => {
    const valid = Array.from(newFiles).filter(f => {
      const ext = f.name.split('.').pop().toLowerCase()
      return ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'txt'].includes(ext)
    })
    if (valid.length < newFiles.length) {
      toast.error('Some files skipped — only PDF, images and TXT supported')
    }
    setFiles(prev => [...prev, ...valid])
  }, [])

  const removeFile = (file) => {
    setFiles(prev => prev.filter(f => f !== file))
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    addFiles(e.dataTransfer.files)
  }

  const handleScan = async () => {
    if (files.length === 0) return
    setScanning(true)
    setScanResults(null)

    try {
      const formData = new FormData()
      files.forEach(f => formData.append('files', f))

      const { data } = await api.post('/documents/smart-extract', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })

      setScanResults(data)

      const ext = data.extracted
      let productName = ''
      if (ext.model) {
        productName = ext.model.startsWith(ext.brand) ? ext.model : `${ext.brand || ''} ${ext.model}`.trim()
      } else if (ext.brand) {
        productName = ext.brand
      }

      setForm(prev => ({
        ...prev,
        name: productName || prev.name,
        brand: ext.brand || prev.brand,
        model: ext.model || prev.model,
        category: ext.category || prev.category,
        serial_number: ext.serial_number || prev.serial_number,
        purchase_price: ext.purchase_price || prev.purchase_price,
        purchase_date: ext.purchase_date || prev.purchase_date,
      }))

      const fieldsFound = Object.values(ext).filter(v => v).length
      if (fieldsFound > 0) {
        toast.success(`Found ${fieldsFound} details from your documents!`)
      } else {
        toast('No warranty info found — fill in the details manually', { icon: '📝' })
      }
    } catch (err) {
      toast.error('Scan failed — try again or enter manually')
    } finally {
      setScanning(false)
    }
  }

  const handleSubmit = async () => {
    if (!form.name.trim()) {
      toast.error('Product name is required')
      return
    }
    setSaving(true)
    try {
      const payload = {
        ...form,
        purchase_price: form.purchase_price ? parseFloat(form.purchase_price) : 0,
        purchase_date: form.purchase_date || null,
      }
      const { data: product } = await api.post('/products/', payload)

      if (files.length > 0) {
        for (const file of files) {
          const fd = new FormData()
          fd.append('product_id', product.id)
          fd.append('doc_type', 'warranty_card')
          fd.append('file', file)
          try {
            await api.post('/documents/upload', fd, {
              headers: { 'Content-Type': 'multipart/form-data' },
            })
          } catch {
            // non-critical
          }
        }
      }

      toast.success('Product added to your vault!')
      navigate(`/product/${product.id}`)
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to add product')
    } finally {
      setSaving(false)
    }
  }

  const inputClass = "w-full px-4 py-3 rounded-xl bg-vault-800 border border-white/10 text-white placeholder-slate-500 focus:border-neon-blue focus:outline-none focus:ring-1 focus:ring-neon-blue/50 transition-all"

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 relative z-10">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-slate-300 hover:text-white mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>

        <div className="flex items-center gap-3 mb-2">
          <motion.div whileHover={{ rotate: 12 }} className="w-12 h-12 rounded-xl bg-neon-blue/15 flex items-center justify-center">
            <Package className="w-6 h-6 text-neon-blue" />
          </motion.div>
          <div>
            <h1 className="text-2xl font-bold text-white">Add Product</h1>
            <p className="text-slate-300 text-sm">Snap your papers or type it in — your choice</p>
          </div>
        </div>

        {/* Mode Toggle */}
        <div className="flex gap-2 my-6">
          <button
            onClick={() => setMode('snap')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium transition-all ${
              mode === 'snap'
                ? 'bg-neon-blue/15 text-neon-blue border border-neon-blue/30'
                : 'bg-white/5 text-slate-300 border border-white/10 hover:border-white/10'
            }`}
          >
            <Camera className="w-4 h-4" />
            Snap & Go
          </button>
          <button
            onClick={() => setMode('manual')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium transition-all ${
              mode === 'manual'
                ? 'bg-neon-blue/15 text-neon-blue border border-neon-blue/30'
                : 'bg-white/5 text-slate-300 border border-white/10 hover:border-white/10'
            }`}
          >
            <FileText className="w-4 h-4" />
            Type Manually
          </button>
        </div>

        <AnimatePresence mode="wait">
          {mode === 'snap' && !scanResults && (
            <motion.div
              key="upload"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              {/* Upload Zone */}
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`glass-card rounded-2xl p-10 border-2 border-dashed cursor-pointer transition-all text-center ${
                  dragOver
                    ? 'border-neon-blue bg-neon-blue/5'
                    : 'border-white/10 hover:border-neon-blue/40 hover:bg-white/[0.02]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
                  onChange={(e) => addFiles(e.target.files)}
                  className="hidden"
                />
                <motion.div
                  animate={dragOver ? { scale: 1.1 } : { scale: 1 }}
                  className="w-16 h-16 rounded-2xl bg-neon-blue/10 border border-neon-blue/20 flex items-center justify-center mx-auto mb-4"
                >
                  <Upload className="w-8 h-8 text-neon-blue" />
                </motion.div>
                <h3 className="text-lg font-semibold text-white mb-2">
                  Drop all your papers here
                </h3>
                <p className="text-sm text-slate-300 max-w-md mx-auto mb-3">
                  Receipt, warranty card, manual, box photo — throw them all in.
                  <br />Our AI reads through everything and picks out what matters.
                </p>
                <p className="text-xs text-slate-400">
                  PDF, photos (JPG/PNG) or text files · No limit on pages
                </p>
              </div>

              {/* File previews */}
              {files.length > 0 && (
                <div className="mt-6">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm text-slate-300">{files.length} file{files.length > 1 ? 's' : ''} ready</span>
                    <button onClick={() => setFiles([])} className="text-xs text-slate-400 hover:text-red-400 transition-colors">Clear all</button>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <AnimatePresence>
                      {files.map((f, i) => (
                        <FilePreview key={`${f.name}-${i}`} file={f} onRemove={removeFile} />
                      ))}
                    </AnimatePresence>
                  </div>

                  <motion.button
                    onClick={handleScan}
                    disabled={scanning}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full mt-6 flex items-center justify-center gap-3 py-4 rounded-xl bg-gradient-to-r from-neon-blue to-neon-cyan text-white font-semibold text-lg hover:shadow-lg hover:shadow-neon-blue/30 transition-all disabled:opacity-60"
                  >
                    {scanning ? (
                      <>
                        <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                          <Loader2 className="w-5 h-5" />
                        </motion.div>
                        Reading your documents...
                      </>
                    ) : (
                      <>
                        <Zap className="w-5 h-5" />
                        Scan & Extract Everything
                      </>
                    )}
                  </motion.button>
                </div>
              )}

              {/* How it works */}
              <div className="mt-8 glass-card rounded-2xl p-6">
                <h4 className="text-sm font-semibold text-white mb-4">How it works</h4>
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { step: '1', title: 'Dump papers', desc: 'Photos, PDFs — everything that came in the box', icon: Upload },
                    { step: '2', title: 'AI reads all', desc: 'We scan every page, extract warranty details', icon: Sparkles },
                    { step: '3', title: 'Review & save', desc: 'Check what we found, hit save. Done.', icon: Check },
                  ].map((s) => (
                    <div key={s.step} className="text-center">
                      <div className="w-10 h-10 rounded-full bg-neon-blue/10 border border-neon-blue/20 flex items-center justify-center mx-auto mb-2">
                        <s.icon className="w-5 h-5 text-neon-blue" />
                      </div>
                      <p className="text-xs font-medium text-white mb-1">{s.title}</p>
                      <p className="text-[10px] text-slate-400">{s.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* After scan: review extracted data */}
          {mode === 'snap' && scanResults && (
            <motion.div
              key="review"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              {/* Scan Summary */}
              <div className="glass-card rounded-2xl p-5 mb-6">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-5 h-5 text-neon-blue" />
                  <h3 className="text-sm font-semibold text-white">
                    Scanned {scanResults.files_processed} file{scanResults.files_processed > 1 ? 's' : ''}
                  </h3>
                </div>
                <div className="space-y-1">
                  {scanResults.file_results.map((r, i) => (
                    <ScanResult key={i} result={r} />
                  ))}
                </div>
                <button
                  onClick={() => { setScanResults(null); setFiles([]) }}
                  className="mt-3 text-xs text-slate-400 hover:text-neon-blue transition-colors"
                >
                  ← Scan different files
                </button>
              </div>

              {/* Pre-filled form */}
              <div className="glass-card rounded-2xl p-6">
                <h3 className="text-sm font-semibold text-white mb-1">Review & confirm</h3>
                <p className="text-xs text-slate-400 mb-5">We filled what we found — fix anything that's wrong</p>

                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Product Name *</label>
                    <input type="text" value={form.name} onChange={update('name')} className={inputClass} placeholder="e.g., Samsung Galaxy S24 Ultra" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">Brand</label>
                      <input type="text" value={form.brand} onChange={update('brand')} className={inputClass} placeholder="e.g., Samsung" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">Model</label>
                      <input type="text" value={form.model} onChange={update('model')} className={inputClass} placeholder="e.g., SM-S928B" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Category</label>
                    <div className="grid grid-cols-5 gap-2">
                      {categories.map((c) => (
                        <motion.button
                          key={c.value} type="button"
                          onClick={() => setForm({ ...form, category: c.value })}
                          whileTap={{ scale: 0.95 }}
                          className={`p-2.5 rounded-xl text-center transition-all text-xs ${
                            form.category === c.value
                              ? 'bg-neon-blue/20 border border-neon-blue/40'
                              : 'bg-white/5 border border-white/10 hover:border-white/10'
                          }`}
                        >
                          <span className="text-lg">{c.emoji}</span>
                          <p className="text-[10px] text-slate-300 mt-0.5">{c.value}</p>
                        </motion.button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">Serial Number</label>
                      <input type="text" value={form.serial_number} onChange={update('serial_number')} className={inputClass} placeholder="Auto-detected or type" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">Purchase Price (₹)</label>
                      <input type="number" value={form.purchase_price} onChange={update('purchase_price')} className={inputClass} placeholder="e.g., 45000" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">Purchase Date</label>
                      <input type="date" value={form.purchase_date} onChange={update('purchase_date')} className={inputClass} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">Seller / Store</label>
                      <input type="text" value={form.seller} onChange={update('seller')} className={inputClass} placeholder="e.g., Amazon" />
                    </div>
                  </div>
                </div>

                <motion.button
                  onClick={handleSubmit}
                  disabled={saving || !form.name.trim()}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full mt-6 flex items-center justify-center gap-2 py-4 rounded-xl bg-gradient-to-r from-neon-blue to-neon-cyan text-white font-semibold hover:shadow-lg hover:shadow-neon-blue/30 transition-all disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Check className="w-5 h-5" />
                      Save to Vault
                    </>
                  )}
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* Manual mode */}
          {mode === 'manual' && (
            <motion.div
              key="manual"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="glass-card rounded-2xl p-6"
            >
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Product Name *</label>
                  <input type="text" value={form.name} onChange={update('name')} className={inputClass} placeholder="e.g., Samsung Galaxy S24 Ultra" autoFocus />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Brand</label>
                    <input type="text" value={form.brand} onChange={update('brand')} className={inputClass} placeholder="e.g., Samsung" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Model</label>
                    <input type="text" value={form.model} onChange={update('model')} className={inputClass} placeholder="e.g., SM-S928B" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Category</label>
                  <div className="grid grid-cols-5 gap-2">
                    {categories.map((c) => (
                      <motion.button
                        key={c.value} type="button"
                        onClick={() => setForm({ ...form, category: c.value })}
                        whileTap={{ scale: 0.95 }}
                        className={`p-2.5 rounded-xl text-center transition-all text-xs ${
                          form.category === c.value
                            ? 'bg-neon-blue/20 border border-neon-blue/40'
                            : 'bg-white/5 border border-white/10 hover:border-white/10'
                        }`}
                      >
                        <span className="text-lg">{c.emoji}</span>
                        <p className="text-[10px] text-slate-300 mt-0.5">{c.value}</p>
                      </motion.button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Purchase Date</label>
                    <input type="date" value={form.purchase_date} onChange={update('purchase_date')} className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Purchase Price (₹)</label>
                    <input type="number" value={form.purchase_price} onChange={update('purchase_price')} className={inputClass} placeholder="e.g., 45000" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Serial Number</label>
                    <input type="text" value={form.serial_number} onChange={update('serial_number')} className={inputClass} placeholder="Optional" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Seller / Store</label>
                    <input type="text" value={form.seller} onChange={update('seller')} className={inputClass} placeholder="e.g., Amazon" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Location</label>
                    <input type="text" value={form.location} onChange={update('location')} className={inputClass} placeholder="e.g., Home" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Assigned To</label>
                    <input type="text" value={form.assigned_to} onChange={update('assigned_to')} className={inputClass} placeholder="e.g., Self" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Notes</label>
                  <textarea value={form.notes} onChange={update('notes')} rows={2} className={inputClass} placeholder="Anything else..." />
                </div>
              </div>

              {/* Upload area in manual mode too */}
              <div className="mt-6 pt-5 border-t border-white/10">
                <p className="text-xs text-slate-300 mb-3">Got documents? Add them too — we'll extract warranty info automatically</p>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-3 p-3 rounded-xl border border-dashed border-white/10 hover:border-neon-blue/30 cursor-pointer transition-all"
                >
                  <Upload className="w-5 h-5 text-slate-400" />
                  <span className="text-xs text-slate-300">Click to add receipts, warranty cards, etc.</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
                    onChange={(e) => addFiles(e.target.files)}
                    className="hidden"
                  />
                </div>
                {files.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {files.map((f, i) => (
                      <FilePreview key={`${f.name}-${i}`} file={f} onRemove={removeFile} />
                    ))}
                  </div>
                )}
              </div>

              <motion.button
                onClick={handleSubmit}
                disabled={saving || !form.name.trim()}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="w-full mt-6 flex items-center justify-center gap-2 py-4 rounded-xl bg-gradient-to-r from-neon-blue to-neon-cyan text-white font-semibold hover:shadow-lg hover:shadow-neon-blue/30 transition-all disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Check className="w-5 h-5" />
                    Save to Vault
                  </>
                )}
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}
