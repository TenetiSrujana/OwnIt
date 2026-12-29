import { motion } from 'framer-motion'

function Shimmer({ className = '' }) {
  return (
    <div className={`relative overflow-hidden rounded-lg bg-white/[0.04] ${className}`}>
      <motion.div
        className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.06] to-transparent"
        animate={{ x: ['-100%', '200%'] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="glass-card rounded-2xl p-5 space-y-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Shimmer className="w-11 h-11 rounded-xl" />
          <div className="space-y-2">
            <Shimmer className="w-32 h-4 rounded" />
            <Shimmer className="w-20 h-3 rounded" />
          </div>
        </div>
        <Shimmer className="w-20 h-6 rounded-full" />
      </div>
      <div className="flex items-center gap-4">
        <Shimmer className="w-11 h-11 rounded-full" />
        <div className="flex-1 grid grid-cols-2 gap-2">
          <Shimmer className="h-14 rounded-lg" />
          <Shimmer className="h-14 rounded-lg" />
        </div>
      </div>
      <Shimmer className="w-full h-1 rounded-full" />
      <div className="flex justify-between">
        <Shimmer className="w-24 h-3 rounded" />
        <Shimmer className="w-16 h-3 rounded" />
      </div>
    </div>
  )
}

export function StatCardSkeleton() {
  return (
    <div className="glass-card rounded-2xl p-5 space-y-3">
      <div className="flex items-center justify-between">
        <Shimmer className="w-20 h-4 rounded" />
        <Shimmer className="w-10 h-10 rounded-xl" />
      </div>
      <Shimmer className="w-16 h-8 rounded" />
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 relative z-10">
      <div className="mb-8 space-y-2">
        <Shimmer className="w-56 h-8 rounded" />
        <Shimmer className="w-72 h-4 rounded" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        {[...Array(5)].map((_, i) => <StatCardSkeleton key={i} />)}
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {[...Array(6)].map((_, i) => <ProductCardSkeleton key={i} />)}
      </div>
    </div>
  )
}

export default Shimmer
