import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Search, Upload, Settings, ArrowRight, Menu, X, Package, Truck, ShieldCheck, LayoutDashboard, BarChart3, AlertTriangle, CheckCircle2, TrendingUp, Layers, Boxes } from "lucide-react";
import { useState } from "react";

// Apple Hello-style Animated Title
function AnimatedTitle({ text, className = "" }: { text: string; className?: string }) {
  const letters = text.split("");

  const container = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08,
        delayChildren: 0.3,
      },
    },
  };

  const child = {
    hidden: {
      opacity: 0,
      y: 50,
      rotateX: -90,
    },
    visible: {
      opacity: 1,
      y: 0,
      rotateX: 0,
      transition: {
        type: "spring",
        damping: 12,
        stiffness: 100,
      },
    },
  };

  return (
    <motion.span
      className={`inline-flex overflow-hidden ${className}`}
      variants={container}
      initial="hidden"
      animate="visible"
      style={{ fontFamily: "'Caveat', cursive" }}
    >
      {letters.map((letter, index) => (
        <motion.span
          key={index}
          variants={child}
          className="inline-block"
          style={{
            textShadow: "0 0 40px rgba(147, 51, 234, 0.3)",
          }}
        >
          {letter === " " ? "\u00A0" : letter}
        </motion.span>
      ))}
    </motion.span>
  );
}

function Navbar() {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Animated Title - Left Side */}
          <div className="flex items-center">
            <AnimatedTitle
              text="Dynamic Inventory Manager"
              className="text-2xl sm:text-3xl font-bold text-purple-600"
            />
          </div>

          {/* Desktop Navigation - Only Login */}
          <div className="hidden md:flex items-center">
            <button
              onClick={() => navigate("/auth")}
              className="text-sm font-medium text-slate-900 hover:text-purple-600 transition-colors px-4 py-2 rounded-full border border-slate-200 hover:border-purple-300"
            >
              Log In
            </button>
          </div>

          {/* Mobile menu button */}
          <button
            className="md:hidden p-2 text-slate-600"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="md:hidden py-4 border-t border-slate-100"
          >
            <div className="flex flex-col gap-4 px-4">
              <button
                onClick={() => navigate("/auth")}
                className="text-sm font-medium text-slate-900 hover:text-purple-600 text-left py-2"
              >
                Log In
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </nav>
  );
}

function GlowCard({
  icon: Icon,
  title,
  description,
  delay = 0,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  delay?: number;
}) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5 }}
      className="relative group"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Glow Effect Background */}
      <motion.div
        className="absolute -inset-1 bg-gradient-to-r from-pink-500 to-purple-500 rounded-2xl blur-xl"
        initial={{ opacity: 0.1 }}
        animate={{ opacity: isHovered ? 0.4 : 0.15 }}
        transition={{ duration: 0.3 }}
      />

      {/* Card Content */}
      <div className="relative bg-white/90 backdrop-blur-sm rounded-xl border border-slate-100 p-6 h-full hover:shadow-lg transition-shadow duration-300">
        <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-100 to-pink-100 flex items-center justify-center mb-4">
          <Icon className="w-6 h-6 text-purple-600" />
        </div>
        <h3 className="text-lg font-semibold text-slate-900 mb-2">{title}</h3>
        <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
      </div>
    </motion.div>
  );
}

export function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto text-center">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 mb-6 leading-tight"
          >
            The{" "}
            <span
              className="text-purple-600"
              style={{ fontFamily: "'Caveat', cursive" }}
            >
              Flawless
            </span>{" "}
            Dynamic Inventory Manager.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="text-lg sm:text-xl text-slate-600 max-w-2xl mx-auto mb-10 leading-relaxed"
          >
            Reduce stockouts and speed up operations with real-time, customizable
            inventory tracking.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.6 }}
          >
            <motion.button
              onClick={() => navigate("/auth")}
              className="inline-flex items-center gap-2 px-8 py-4 bg-slate-900 text-white font-medium rounded-full hover:bg-slate-800 transition-colors"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.98 }}
            >
              Get Started
              <ArrowRight className="w-5 h-5" />
            </motion.button>
          </motion.div>
        </div>
      </section>

      {/* Feature Cards Section */}
      <section id="features" className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl font-bold text-slate-900 mb-4">
              Powerful Features
            </h2>
            <p className="text-slate-600 max-w-xl mx-auto">
              Everything you need to manage your inventory efficiently
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            <GlowCard
              icon={Settings}
              title="Dynamic Schema"
              description="Create custom product categories with flexible fields. Adapt your inventory structure to match your business needs."
              delay={0}
            />
            <GlowCard
              icon={Search}
              title="Instant Search"
              description="Find any product instantly with powerful search across names, SKUs, and custom attributes."
              delay={0.1}
            />
            <GlowCard
              icon={Upload}
              title="Bulk Upload"
              description="Import thousands of products in seconds with our intelligent CSV mapping and validation system."
              delay={0.2}
            />
          </div>
        </div>
      </section>

      {/* Showcase Section 1: Flawless Replenishment Workflow */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-6">
              Flawless{" "}
              <span style={{ fontFamily: "'Caveat', cursive" }} className="text-purple-600">
                replenishments
              </span>
            </h2>
            <p className="text-lg text-slate-600 max-w-3xl mx-auto leading-relaxed">
              Never run out-of-stock with smart replenishment strategies. Let the system propose 
              purchase orders automatically when inventory hits minimum thresholds. 
              Eliminate manual tracking errors and stockout surprises.
            </p>
          </motion.div>

          {/* Workflow Diagram */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="bg-slate-50 rounded-3xl p-8 md:p-12"
          >
            <div className="flex flex-col md:flex-row items-center justify-center gap-6 md:gap-8">
              {/* Step 1 */}
              <div className="flex flex-col items-center text-center">
                <div className="w-20 h-20 bg-blue-100 rounded-2xl flex items-center justify-center mb-4 shadow-sm">
                  <AlertTriangle className="w-10 h-10 text-blue-600" />
                </div>
                <h3 className="font-semibold text-slate-900 mb-1">Low Stock Alert</h3>
                <p className="text-sm text-slate-500 max-w-[140px]">System detects inventory below threshold</p>
              </div>

              {/* Arrow */}
              <div className="hidden md:flex flex-col items-center">
                <div className="w-16 h-0.5 bg-gradient-to-r from-blue-300 to-purple-300"></div>
                <div className="text-purple-400 text-2xl">→</div>
              </div>

              {/* Step 2 */}
              <div className="flex flex-col items-center text-center">
                <div className="w-20 h-20 bg-purple-100 rounded-2xl flex items-center justify-center mb-4 shadow-sm">
                  <BarChart3 className="w-10 h-10 text-purple-600" />
                </div>
                <h3 className="font-semibold text-slate-900 mb-1">Smart Analysis</h3>
                <p className="text-sm text-slate-500 max-w-[140px]">Calculate optimal reorder quantities</p>
              </div>

              {/* Arrow */}
              <div className="hidden md:flex flex-col items-center">
                <div className="w-16 h-0.5 bg-gradient-to-r from-purple-300 to-pink-300"></div>
                <div className="text-pink-400 text-2xl">→</div>
              </div>

              {/* Step 3 */}
              <div className="flex flex-col items-center text-center">
                <div className="w-20 h-20 bg-pink-100 rounded-2xl flex items-center justify-center mb-4 shadow-sm">
                  <Truck className="w-10 h-10 text-pink-600" />
                </div>
                <h3 className="font-semibold text-slate-900 mb-1">Auto Reorder</h3>
                <p className="text-sm text-slate-500 max-w-[140px]">Generate purchase orders automatically</p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Showcase Section 2: Problem - Manual Tracking Chaos */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-slate-50">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left: Text Content */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-red-100 rounded-full mb-6">
                <AlertTriangle className="w-4 h-4 text-red-600" />
                <span className="text-sm font-medium text-red-700">The Problem</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-6">
                Drowning in{" "}
                <span style={{ fontFamily: "'Caveat', cursive" }} className="text-red-500">
                  spreadsheets
                </span>{" "}
                and paper logs?
              </h2>
              <div className="space-y-4 text-slate-600">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-red-600 text-xs">✕</span>
                  </div>
                  <p>Multiple versions of inventory lists floating around</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-red-600 text-xs">✕</span>
                  </div>
                  <p>Stockouts happening because reorder points were missed</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-red-600 text-xs">✕</span>
                  </div>
                  <p>Warehouse staff spending hours counting and recounting</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-red-600 text-xs">✕</span>
                  </div>
                  <p>No visibility into what's actually in stock vs. what's on paper</p>
                </div>
              </div>
            </motion.div>

            {/* Right: Visual Representation */}
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="relative"
            >
              <div className="bg-white rounded-2xl shadow-xl p-6 border border-slate-200">
                <div className="flex items-center gap-3 mb-4 pb-4 border-b border-slate-100">
                  <div className="w-3 h-3 rounded-full bg-red-400"></div>
                  <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
                  <div className="w-3 h-3 rounded-full bg-green-400"></div>
                  <span className="ml-2 text-sm text-slate-400">Inventory_Tracking_v3_FINAL.xlsx</span>
                </div>
                <div className="space-y-3">
                  <div className="h-4 bg-slate-100 rounded w-3/4"></div>
                  <div className="h-4 bg-slate-100 rounded w-full"></div>
                  <div className="h-4 bg-red-100 rounded w-5/6 border-l-4 border-red-400"></div>
                  <div className="h-4 bg-slate-100 rounded w-full"></div>
                  <div className="h-4 bg-yellow-100 rounded w-4/5 border-l-4 border-yellow-400"></div>
                  <div className="h-4 bg-slate-100 rounded w-full"></div>
                  <div className="h-4 bg-slate-100 rounded w-2/3"></div>
                </div>
                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs text-red-500 font-medium">⚠ 12 discrepancies found</span>
                  <span className="text-xs text-slate-400">Last updated: 3 days ago</span>
                </div>
              </div>
              {/* Floating notification */}
              <div className="absolute -top-4 -right-4 bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg text-sm font-medium animate-pulse">
                Out of Stock!
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Showcase Section 3: Solution - Real-time Dashboard */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left: Dashboard Preview */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="order-2 lg:order-1"
            >
              <div className="bg-slate-900 rounded-2xl shadow-2xl p-4 md:p-6">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-3 h-3 rounded-full bg-red-500"></div>
                  <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                  <div className="w-3 h-3 rounded-full bg-green-500"></div>
                  <span className="ml-4 text-slate-400 text-sm">InventoryOS Dashboard</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-800 rounded-lg p-4">
                    <div className="text-slate-400 text-xs mb-1">Total Items</div>
                    <div className="text-white text-2xl font-bold">2,847</div>
                    <div className="text-green-400 text-xs mt-1">↑ 12% this month</div>
                  </div>
                  <div className="bg-slate-800 rounded-lg p-4">
                    <div className="text-slate-400 text-xs mb-1">Low Stock Alerts</div>
                    <div className="text-white text-2xl font-bold">3</div>
                    <div className="text-yellow-400 text-xs mt-1">⚠ Action needed</div>
                  </div>
                  <div className="bg-slate-800 rounded-lg p-4 col-span-2">
                    <div className="text-slate-400 text-xs mb-2">Recent Transactions</div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-300">Stock In - Electronics</span>
                        <span className="text-green-400">+500</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-300">Stock Out - Warehouse A</span>
                        <span className="text-red-400">-125</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-300">Transfer - Dock to Shelf</span>
                        <span className="text-blue-400">↻ 350</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Right: Text Content */}
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="order-1 lg:order-2"
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-green-100 rounded-full mb-6">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
                <span className="text-sm font-medium text-green-700">The Solution</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-6">
                Real-time visibility,{" "}
                <span style={{ fontFamily: "'Caveat', cursive" }} className="text-purple-600">
                  zero guesswork
                </span>
              </h2>
              <p className="text-lg text-slate-600 mb-6 leading-relaxed">
                Know exactly what's in stock, where it is, and when to reorder — all in one dashboard. 
                Every transaction is tracked in real-time across all warehouse locations.
              </p>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                  </div>
                  <p className="text-slate-600">Instant stock updates with every scan or transaction</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                  </div>
                  <p className="text-slate-600">Automated low-stock alerts before you run out</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                  </div>
                  <p className="text-slate-600">Multi-location tracking with transfer history</p>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Showcase Section 4: Smart Picking Strategies */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-slate-50">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
              <span style={{ fontFamily: "'Caveat', cursive" }} className="text-purple-600">
                Minimize
              </span>{" "}
              picking movements
            </h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              Choose the right strategy for your warehouse. Reduce travel time by up to 40% 
              with intelligent picking route optimization.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Picking Strategy 1 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0 }}
              className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100"
            >
              <div className="h-32 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl mb-4 flex items-center justify-center">
                <Layers className="w-12 h-12 text-blue-600" />
              </div>
              <h3 className="text-xl font-semibold text-slate-900 mb-2">Zone Picking</h3>
              <p className="text-slate-600 text-sm mb-4">
                Divide warehouse into zones. Pickers stay in assigned areas 
                and pass orders between zones.
              </p>
              <div className="flex items-center gap-2 text-xs text-blue-600 font-medium">
                <TrendingUp className="w-4 h-4" />
                <span>Best for: Large warehouses</span>
              </div>
            </motion.div>

            {/* Picking Strategy 2 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100"
            >
              <div className="h-32 bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl mb-4 flex items-center justify-center">
                <Boxes className="w-12 h-12 text-purple-600" />
              </div>
              <h3 className="text-xl font-semibold text-slate-900 mb-2">Batch Picking</h3>
              <p className="text-slate-600 text-sm mb-4">
                Pick multiple orders in one trip. Group similar items together 
                to minimize back-and-forth walking.
              </p>
              <div className="flex items-center gap-2 text-xs text-purple-600 font-medium">
                <TrendingUp className="w-4 h-4" />
                <span>Best for: High-volume orders</span>
              </div>
            </motion.div>

            {/* Picking Strategy 3 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100"
            >
              <div className="h-32 bg-gradient-to-br from-green-50 to-teal-50 rounded-xl mb-4 flex items-center justify-center">
                <LayoutDashboard className="w-12 h-12 text-green-600" />
              </div>
              <h3 className="text-xl font-semibold text-slate-900 mb-2">Wave Picking</h3>
              <p className="text-slate-600 text-sm mb-4">
                Schedule picks by time slots or shipping carriers. 
                Group orders with similar deadlines together.
              </p>
              <div className="flex items-center gap-2 text-xs text-green-600 font-medium">
                <TrendingUp className="w-4 h-4" />
                <span>Best for: Time-sensitive shipping</span>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-slate-200">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-sm text-slate-500">
            © 2024 InventoryOS. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <a href="#" className="text-sm text-slate-500 hover:text-slate-700">
              Privacy
            </a>
            <a href="#" className="text-sm text-slate-500 hover:text-slate-700">
              Terms
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
