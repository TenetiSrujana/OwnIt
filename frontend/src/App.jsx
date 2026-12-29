import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AnimatePresence, motion } from 'framer-motion'
import { lazy, Suspense } from 'react'
import authStore from './store/authStore'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import AddProduct from './pages/AddProduct'
import ProductDetail from './pages/ProductDetail'
import Analytics from './pages/Analytics'
import AIChat from './pages/AIChat'
import Reminders from './pages/Reminders'
import Navbar from './components/Navbar'
import ParticlesBg from './components/ParticlesBg'

function ProtectedRoute({ children }) {
  const token = authStore((s) => s.token)
  return token ? children : <Navigate to="/login" />
}

const pageVariants = {
  initial: { opacity: 0, y: 12 },
  enter: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.15 } },
}

function PageWrap({ children }) {
  return (
    <motion.div variants={pageVariants} initial="initial" animate="enter" exit="exit">
      {children}
    </motion.div>
  )
}

export default function App() {
  const token = authStore((s) => s.token)
  const location = useLocation()

  return (
    <div className="min-h-screen bg-vault-900 bg-grid relative">
      <ParticlesBg />
      <Toaster
        position="top-right"
        toastOptions={{
          style: { background: '#18181b', color: '#e4e4e7', border: '1px solid rgba(249,115,22,0.2)' },
        }}
      />
      {token && <Navbar />}
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={token ? <Navigate to="/dashboard" /> : <PageWrap><Landing /></PageWrap>} />
          <Route path="/login" element={<PageWrap><Login /></PageWrap>} />
          <Route path="/register" element={<PageWrap><Register /></PageWrap>} />
          <Route path="/dashboard" element={<ProtectedRoute><PageWrap><Dashboard /></PageWrap></ProtectedRoute>} />
          <Route path="/add-product" element={<ProtectedRoute><PageWrap><AddProduct /></PageWrap></ProtectedRoute>} />
          <Route path="/product/:id" element={<ProtectedRoute><PageWrap><ProductDetail /></PageWrap></ProtectedRoute>} />
          <Route path="/analytics" element={<ProtectedRoute><PageWrap><Analytics /></PageWrap></ProtectedRoute>} />
          <Route path="/reminders" element={<ProtectedRoute><PageWrap><Reminders /></PageWrap></ProtectedRoute>} />
          <Route path="/ai-chat/:id" element={<ProtectedRoute><PageWrap><AIChat /></PageWrap></ProtectedRoute>} />
        </Routes>
      </AnimatePresence>
    </div>
  )
}
