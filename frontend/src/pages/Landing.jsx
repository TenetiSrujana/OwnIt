import { Link } from 'react-router-dom'
import { useState, useEffect, useRef } from 'react'
import { motion, useScroll, useTransform, useInView } from 'framer-motion'
import {
  Shield, Upload, Brain, FileSearch, Bell, AlertTriangle,
  Zap, Users, QrCode, ArrowRight, ChevronDown, Sparkles,
  IndianRupee, ShieldCheck, FileText, Eye, Lock, Heart,
  CheckCircle2, Star, TrendingUp
} from 'lucide-react'

const features = [
  { icon: Upload, title: 'Smart Upload', desc: 'Upload bills, warranty cards, or entire PDF booklets. AI extracts dates, coverage, serial numbers automatically.', color: '#fb923c', gradient: 'from-orange-500/20 to-amber-500/20' },
  { icon: Brain, title: 'AI Coverage Agent', desc: 'Ask "Is screen damage covered?" — get answers with clause citations from your documents.', color: '#f472b6', gradient: 'from-pink-500/20 to-rose-500/20' },
  { icon: FileSearch, title: 'Claim Readiness', desc: 'Know how prepared you are. Missing documents, expired dates, exclusions — all in one score.', color: '#fbbf24', gradient: 'from-amber-500/20 to-yellow-500/20' },
  { icon: Bell, title: 'Expiry Alerts', desc: 'Never miss a warranty expiry. Get reminded before it\'s too late.', color: '#facc15', gradient: 'from-yellow-500/20 to-orange-500/20' },
  { icon: AlertTriangle, title: 'AI Complaint Drafter', desc: 'AI writes professional service complaints for you. Just tell it what broke.', color: '#f87171', gradient: 'from-red-500/20 to-rose-500/20' },
  { icon: Zap, title: 'Product Health Score', desc: 'Visual health dashboard — warranty status, maintenance schedule, claim readiness — at a glance.', color: '#34d399', gradient: 'from-green-500/20 to-emerald-500/20' },
  { icon: ShieldCheck, title: 'Warranty Transfer', desc: 'Selling your product? Transfer warranty ownership digitally with full history.', color: '#a78bfa', gradient: 'from-violet-500/20 to-purple-500/20' },
  { icon: TrendingUp, title: 'Smart Analytics', desc: 'See your total warranty value, protection rate, spending trends — know exactly where you stand.', color: '#2dd4bf', gradient: 'from-teal-500/20 to-emerald-500/20' },
]

const problems = [
  { text: "Lost the bill for a ₹45,000 phone. Service centre refused warranty.", stat: "₹45K", label: "lost" },
  { text: "Fridge compressor failed. Didn't know the 5-year compressor warranty was separate.", stat: "5yr", label: "missed" },
  { text: "Extended warranty expired 3 days ago. Nobody reminded me.", stat: "3 days", label: "too late" },
  { text: "Service centre asked for serial number. Had to unscrew the product to find it.", stat: "2hrs", label: "wasted" },
  { text: "Seller said \"warranty covers everything\" — it didn't. No written proof.", stat: "Scam", label: "trapped" },
]

const techStack = [
  { name: 'LangGraph', desc: 'Multi-agent AI pipeline' },
  { name: 'LangChain', desc: 'LLM orchestration' },
  { name: 'ChromaDB', desc: 'RAG vector search' },
  { name: 'FastAPI', desc: 'High-perf backend' },
  { name: 'React 18', desc: 'Modern UI framework' },
  { name: 'Framer Motion', desc: 'Fluid animations' },
]

function TypeWriter({ text, delay = 0 }) {
  const [displayed, setDisplayed] = useState('')
  const [started, setStarted] = useState(false)

  useEffect(() => {
    const startTimeout = setTimeout(() => setStarted(true), delay)
    return () => clearTimeout(startTimeout)
  }, [delay])

  useEffect(() => {
    if (!started) return
    let i = 0
    const interval = setInterval(() => {
      setDisplayed(text.slice(0, i + 1))
      i++
      if (i >= text.length) clearInterval(interval)
    }, 40)
    return () => clearInterval(interval)
  }, [started, text])

  return (
    <span>
      {displayed}
      {started && displayed.length < text.length && (
        <motion.span animate={{ opacity: [1, 0] }} transition={{ duration: 0.5, repeat: Infinity }} className="text-neon-blue">|</motion.span>
      )}
    </span>
  )
}

function CountUp({ end, suffix = '', prefix = '', duration = 2000 }) {
  const [count, setCount] = useState(0)
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true })

  useEffect(() => {
    if (!isInView) return
    let start = 0
    const step = end / (duration / 16)
    const timer = setInterval(() => {
      start += step
      if (start >= end) { setCount(end); clearInterval(timer) }
      else setCount(Math.round(start))
    }, 16)
    return () => clearInterval(timer)
  }, [isInView, end, duration])

  return <span ref={ref}>{prefix}{count.toLocaleString()}{suffix}</span>
}

function FeatureCard({ feature, index }) {
  const [hovered, setHovered] = useState(false)
  const Icon = feature.icon

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: index * 0.06 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative group"
    >
      <div className={`glass-card-interactive rounded-2xl p-6 h-full bg-gradient-to-br ${feature.gradient} relative overflow-hidden`}>
        <motion.div
          animate={hovered ? { scale: 1.5, opacity: 0.15 } : { scale: 1, opacity: 0 }}
          transition={{ duration: 0.4 }}
          className="absolute -top-4 -right-4 w-32 h-32 rounded-full"
          style={{ background: feature.color }}
        />
        <div className="relative z-10">
          <motion.div
            animate={hovered ? { rotate: [0, -10, 10, 0], scale: 1.1 } : { rotate: 0, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
            style={{ background: `${feature.color}20`, color: feature.color }}
          >
            <Icon className="w-6 h-6" />
          </motion.div>
          <h3 className="font-semibold text-white mb-2">{feature.title}</h3>
          <p className="text-sm text-slate-300 leading-relaxed">{feature.desc}</p>
        </div>
      </div>
    </motion.div>
  )
}

function HowItWorksStep({ step, index }) {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, margin: "-100px" })

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, x: index % 2 === 0 ? -50 : 50 }}
      animate={isInView ? { opacity: 1, x: 0 } : {}}
      transition={{ duration: 0.6, delay: 0.1 }}
      className="flex items-start gap-6"
    >
      <div className="shrink-0">
        <motion.div
          animate={isInView ? { scale: [0.5, 1.2, 1] } : {}}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="w-14 h-14 rounded-2xl bg-gradient-to-br from-neon-blue to-neon-purple flex items-center justify-center text-white text-xl font-bold shadow-lg shadow-neon-blue/30"
        >
          {index + 1}
        </motion.div>
      </div>
      <div>
        <h4 className="text-lg font-semibold text-white mb-1">{step.title}</h4>
        <p className="text-slate-300 text-sm leading-relaxed">{step.desc}</p>
      </div>
    </motion.div>
  )
}

export default function Landing() {
  const { scrollYProgress } = useScroll()
  const heroOpacity = useTransform(scrollYProgress, [0, 0.15], [1, 0])
  const heroScale = useTransform(scrollYProgress, [0, 0.15], [1, 0.95])

  const steps = [
    { title: 'Buy a Product', desc: 'Phone, laptop, fridge, AC — anything with a warranty or bill.' },
    { title: 'Upload Your Documents', desc: 'Smart guide tells you exactly what to upload. Just the bill and warranty card — not the 100-page manual.' },
    { title: 'AI Scans & Organizes', desc: 'Our LangGraph AI pipeline extracts dates, coverage, serial numbers, and flags missing info.' },
    { title: 'Stay Protected Forever', desc: 'Get alerts before expiry, check coverage instantly, file claims with AI-drafted service requests.' },
  ]

  return (
    <div className="relative z-10 overflow-hidden">
      {/* Animated gradient orbs */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <motion.div animate={{ x: [0, 100, 0], y: [0, -50, 0] }} transition={{ duration: 20, repeat: Infinity }}
          className="absolute top-20 left-1/4 w-96 h-96 bg-neon-blue/[0.12] rounded-full blur-[120px]" />
        <motion.div animate={{ x: [0, -80, 0], y: [0, 60, 0] }} transition={{ duration: 25, repeat: Infinity }}
          className="absolute top-1/2 right-1/4 w-80 h-80 bg-neon-purple/[0.12] rounded-full blur-[100px]" />
        <motion.div animate={{ x: [0, 50, 0], y: [0, -30, 0] }} transition={{ duration: 15, repeat: Infinity }}
          className="absolute bottom-20 left-1/3 w-72 h-72 bg-neon-cyan/[0.08] rounded-full blur-[80px]" />
      </div>

      {/* Landing Nav */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass border-b border-orange-500/15">
        <div className="flex items-center justify-between max-w-6xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex items-center gap-2">
            <motion.div animate={{ rotate: [0, 5, -5, 0] }} transition={{ duration: 4, repeat: Infinity }}>
              <Shield className="w-7 h-7 text-neon-blue" />
            </motion.div>
            <span className="text-lg font-bold gradient-text">OwnIt</span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login" className="px-5 py-2 rounded-lg text-sm text-slate-300 hover:text-white transition-colors">
              Login
            </Link>
            <Link to="/register" className="px-5 py-2 rounded-xl bg-gradient-to-r from-neon-blue to-neon-cyan text-white text-sm font-medium hover:shadow-lg hover:shadow-neon-blue/30 transition-all">
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <motion.section style={{ opacity: heroOpacity, scale: heroScale }}
        className="min-h-screen flex flex-col justify-center items-center px-4 text-center relative pt-20">
        <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}
          className="max-w-5xl mx-auto">

          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass mb-8 text-sm text-neon-cyan">
            <Sparkles className="w-4 h-4" />
            AI-Powered Product Ownership Platform
          </motion.div>

          {/* Animated Shield */}
          <motion.div className="relative w-48 h-48 mx-auto mb-8"
            animate={{ y: [0, -12, 0] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}>
            <svg viewBox="0 0 200 220" className="w-full h-full animate-shield-pulse">
              <defs>
                <linearGradient id="sg" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fb923c" />
                  <stop offset="50%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#f472b6" />
                </linearGradient>
                <linearGradient id="ig" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fb923c" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#f472b6" stopOpacity="0.1" />
                </linearGradient>
              </defs>
              <path d="M100 10 L180 50 L180 120 C180 170 140 200 100 215 C60 200 20 170 20 120 L20 50 Z"
                fill="url(#ig)" stroke="url(#sg)" strokeWidth="2" />
              <path d="M100 35 L155 60 L155 115 C155 150 130 175 100 185 C70 175 45 150 45 115 L45 60 Z"
                fill="none" stroke="url(#sg)" strokeWidth="1" strokeDasharray="4 4" opacity="0.4" />
              <motion.path d="M75 110 L92 127 L128 91" fill="none" stroke="#10b981" strokeWidth="4"
                strokeLinecap="round" strokeLinejoin="round"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                transition={{ duration: 1.5, delay: 0.8, ease: 'easeOut' }} />
            </svg>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-neon-blue/10 rounded-full blur-3xl" />
          </motion.div>

          <h1 className="text-5xl sm:text-7xl font-black mb-6 leading-tight">
            <span className="text-white"><TypeWriter text="Own Every Purchase." delay={300} /></span>
            <br />
            <span className="gradient-text"><TypeWriter text="Protect Every Penny." delay={1500} /></span>
          </h1>

          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.5 }}
            className="text-lg sm:text-xl text-slate-300 max-w-2xl mx-auto mb-10 leading-relaxed">
            Upload bills and warranty cards once. When things break, our AI agent checks coverage, drafts complaints,
            and tells you exactly what to ask — so you never lose money to lost paperwork or sneaky scams.
          </motion.p>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 3 }}
            className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/register"
              className="group inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-neon-blue to-neon-cyan text-white font-semibold text-lg hover:shadow-xl hover:shadow-neon-blue/30 transition-all hover:-translate-y-0.5">
              Start Protecting <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
            <a href="#problems"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-xl glass text-slate-300 font-medium text-lg hover:border-neon-blue/30 transition-all">
              See Why <ChevronDown className="w-5 h-5 animate-bounce" />
            </a>
          </motion.div>
        </motion.div>

        {/* Scroll indicator */}
        <motion.div animate={{ y: [0, 10, 0] }} transition={{ duration: 2, repeat: Infinity }}
          className="absolute bottom-8 left-1/2 -translate-x-1/2">
          <ChevronDown className="w-6 h-6 text-slate-500" />
        </motion.div>
      </motion.section>

      {/* Stats Counter Bar */}
      <section className="py-16 px-4 relative">
        <div className="max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-6">
          {[
            { value: 100, suffix: '%', label: 'Free Forever', icon: Heart },
            { value: 5, suffix: '+', label: 'AI Agent Nodes', icon: Brain },
            { value: 10, suffix: '+', label: 'Product Categories', icon: QrCode },
            { value: 6, suffix: '', label: 'Tech Stack Layers', icon: Zap },
          ].map((s, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }} transition={{ delay: i * 0.1 }}
              className="text-center glass-card rounded-2xl p-6">
              <s.icon className="w-6 h-6 mx-auto mb-2 text-neon-cyan" />
              <p className="text-3xl sm:text-4xl font-black text-white">
                <CountUp end={s.value} suffix={s.suffix} />
              </p>
              <p className="text-xs text-slate-500 mt-1 uppercase tracking-wider">{s.label}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Problems */}
      <section id="problems" className="py-24 px-4">
        <div className="max-w-5xl mx-auto">
          <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mb-16">
            <h2 className="text-3xl sm:text-5xl font-bold text-white mb-4">Sound Familiar?</h2>
            <p className="text-slate-300 text-lg">Real problems. Real money lost. OwnIt fixes all of them.</p>
          </motion.div>

          <div className="space-y-4">
            {problems.map((p, i) => (
              <motion.div key={i}
                initial={{ opacity: 0, x: i % 2 === 0 ? -40 : 40 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08, type: 'spring', stiffness: 80 }}
                className="glass-card-interactive rounded-xl p-5 flex items-center gap-4">
                <div className="w-14 h-14 rounded-xl bg-neon-red/10 flex items-center justify-center shrink-0">
                  <div className="text-center">
                    <span className="text-neon-red font-bold text-sm">{p.stat}</span>
                    <span className="block text-[9px] text-slate-500 uppercase">{p.label}</span>
                  </div>
                </div>
                <p className="text-slate-300 text-sm sm:text-base">{p.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mb-16">
            <h2 className="text-3xl sm:text-5xl font-bold text-white mb-4">Everything You Need</h2>
            <p className="text-slate-300 text-lg">Not just a reminder app. A complete product ownership intelligence system.</p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {features.map((f, i) => <FeatureCard key={i} feature={f} index={i} />)}
          </div>
        </div>
      </section>

      {/* How it Works */}
      <section className="py-24 px-4">
        <div className="max-w-3xl mx-auto">
          <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mb-16">
            <h2 className="text-3xl sm:text-5xl font-bold text-white mb-4">How It Works</h2>
            <p className="text-slate-300 text-lg">Four steps. Zero hassle.</p>
          </motion.div>

          <div className="space-y-8 relative">
            <div className="absolute left-7 top-14 bottom-14 w-px bg-gradient-to-b from-neon-blue via-neon-purple to-neon-cyan opacity-20" />
            {steps.map((step, i) => <HowItWorksStep key={i} step={step} index={i} />)}
          </div>
        </div>
      </section>

      {/* Tech Stack */}
      <section className="py-24 px-4">
        <div className="max-w-4xl mx-auto">
          <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3">Built With Modern Tech</h2>
            <p className="text-slate-500 text-sm">Interview-ready architecture with cutting-edge AI tools</p>
          </motion.div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {techStack.map((t, i) => (
              <motion.div key={t.name}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="glass-card rounded-xl p-5 text-center group hover:border-neon-blue/40 transition-all">
                <p className="text-white font-semibold font-mono text-sm mb-1 group-hover:text-neon-blue transition-colors">{t.name}</p>
                <p className="text-xs text-slate-500">{t.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-4">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }}
          className="max-w-3xl mx-auto text-center glass-card rounded-3xl p-12 gradient-border relative overflow-hidden">
          <motion.div animate={{ rotate: 360 }} transition={{ duration: 60, repeat: Infinity, ease: 'linear' }}
            className="absolute -top-20 -right-20 w-60 h-60 bg-neon-blue/5 rounded-full blur-3xl" />
          <Shield className="w-16 h-16 text-neon-blue mx-auto mb-6" />
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">Stop Losing Money</h2>
          <p className="text-slate-300 mb-8 text-lg">
            Every product you own deserves protection. Upload once, stay covered forever.
          </p>
          <Link to="/register"
            className="group inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-neon-blue to-neon-purple text-white font-semibold text-lg hover:shadow-xl hover:shadow-neon-blue/30 transition-all hover:-translate-y-0.5">
            Get Started Free <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-white/10">
        <div className="max-w-6xl mx-auto flex items-center justify-between text-sm text-slate-500">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-neon-blue" />
            OwnIt
          </div>
          <p>Built with AI. Your documents stay private.</p>
        </div>
      </footer>
    </div>
  )
}
