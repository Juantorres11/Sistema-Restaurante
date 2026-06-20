"use client"

import { useState, useEffect, useMemo } from "react"
import {
  useApp, Order, OrderStatus, OrderType, OrderItem, OrderItemExtra,
  formatCurrency, getOrderElapsedMinutes, getOrderTimerStatus, isOrderDelayed
} from "@/lib/store"
import {
  Plus, Clock, CheckCircle, Truck, DollarSign, X, ChevronDown,
  Timer, AlertTriangle, ShoppingCart, MapPin, Users, Minus, Search, Filter
} from "lucide-react"
import { CreateOrderModal } from "./CreateOrderModal"
import { OrderDetailModal } from "./OrderDetailModal"

function OrderCard({ order, onView }: { order: Order; onView: (o: Order) => void }) {
  const { dispatch } = useApp()
  const [elapsed, setElapsed] = useState(getOrderElapsedMinutes(order))
  const totalMinutes = order.estimatedMinutes + order.additionalMinutes
  const timerStatus = getOrderTimerStatus(order)
  const delayed = isOrderDelayed(order)

  useEffect(() => {
    if (order.status !== "pendiente" && order.status !== "listo") return
    const interval = setInterval(() => setElapsed(getOrderElapsedMinutes(order)), 10000)
    return () => clearInterval(interval)
  }, [order])

  const statusConfig = {
    pendiente: { label: "Pendiente", color: "text-yellow-400", bg: "bg-yellow-400/10", border: "border-yellow-400/30" },
    listo: { label: "Listo", color: "text-emerald-400", bg: "bg-emerald-400/10", border: "border-emerald-400/30" },
    entregado: { label: "Entregado", color: "text-blue-400", bg: "bg-blue-400/10", border: "border-blue-400/30" },
    pagado: { label: "Pagado", color: "text-primary", bg: "bg-primary/10", border: "border-primary/30" },
  }
  const typeConfig = {
    mesa: { label: "Mesa", icon: Users, color: "text-purple-400" },
    "para-llevar": { label: "Para llevar", icon: ShoppingCart, color: "text-blue-400" },
    domicilio: { label: "Domicilio", icon: MapPin, color: "text-emerald-400" },
  }
  const sc = statusConfig[order.status]
  const tc = typeConfig[order.type]

  const handleAddTime = (minutes: number) => {
    dispatch({ type: "ADD_TIME_TO_ORDER", payload: { id: order.id, minutes } })
  }

  return (
    <div className={`stat-card rounded-2xl p-5 card-hover border transition-all ${
      delayed && (order.status === "pendiente" || order.status === "listo")
        ? "border-red-500/40 bg-red-500/5"
        : "border-white/8"
    }`}>
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-black text-foreground">#{order.orderNumber}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${sc.bg} ${sc.color} border ${sc.border}`}>
              {sc.label}
            </span>
            {delayed && (order.status === "pendiente" || order.status === "listo") && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/30 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                Retrasado
              </span>
            )}
          </div>
          <div className={`flex items-center gap-1 mt-1 text-xs ${tc.color}`}>
            <tc.icon className="w-3 h-3" />
            {tc.label}
            {order.type === "mesa" && ` · Mesa ${order.tableNumber}`}
            {order.type !== "mesa" && order.customerName && ` · ${order.customerName}`}
          </div>
        </div>
        {(order.status === "pendiente" || order.status === "listo") && (
          <div className={`text-right ${
            timerStatus === "rojo" ? "timer-red" :
            timerStatus === "amarillo" ? "timer-yellow" : "timer-green"
          }`}>
            <div className="text-lg font-black flex items-center gap-1">
              <Clock className="w-4 h-4" />
              {elapsed}m
            </div>
            <div className="text-xs text-muted-foreground">/ {totalMinutes}m</div>
          </div>
        )}
      </div>

      {/* Items */}
      <div className="space-y-1 mb-3">
        {order.items.map(item => (
          <div key={item.id} className="text-xs text-muted-foreground flex justify-between">
            <span>{item.quantity}x {item.productName}</span>
            <span>{formatCurrency(item.subtotal)}</span>
          </div>
        ))}
      </div>

      {/* Timer progress */}
      {(order.status === "pendiente" || order.status === "listo") && (
        <div className="mb-3">
          <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
            <div className="h-full rounded-full transition-all"
              style={{
                width: `${Math.min(100, (elapsed / totalMinutes) * 100)}%`,
                background: timerStatus === "rojo" ? "oklch(0.65 0.22 27)" :
                  timerStatus === "amarillo" ? "oklch(0.85 0.18 90)" : "oklch(0.70 0.18 140)"
              }} />
          </div>
        </div>
      )}

      {/* Total */}
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs text-muted-foreground">Total</span>
        <span className="text-base font-black text-primary">{formatCurrency(order.total)}</span>
      </div>

      {/* Add time buttons (pending/ready only) */}
      {(order.status === "pendiente" || order.status === "listo") && (
        <div className="flex gap-2 mb-3">
          {[5, 10].map(m => (
            <button key={m} onClick={() => handleAddTime(m)}
              className="flex-1 py-1.5 rounded-lg glass border border-white/10 text-xs text-muted-foreground hover:text-foreground hover:border-primary/30 transition-all">
              +{m}m
            </button>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        <button onClick={() => onView(order)}
          className="flex-1 py-2 rounded-xl glass border border-white/10 text-xs font-semibold text-foreground hover:border-primary/30 transition-all">
          Detalles
        </button>
        {order.status === "pendiente" && (
          <button onClick={() => dispatch({ type: "UPDATE_ORDER_STATUS", payload: { id: order.id, status: "listo" } })}
            className="flex-1 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/30 transition-all">
            Marcar Listo
          </button>
        )}
        {order.status === "listo" && (
          <button onClick={() => dispatch({ type: "UPDATE_ORDER_STATUS", payload: { id: order.id, status: "entregado" } })}
            className="flex-1 py-2 rounded-xl bg-blue-500/20 border border-blue-500/30 text-xs font-semibold text-blue-400 hover:bg-blue-500/30 transition-all">
            Entregar
          </button>
        )}
        {order.status === "entregado" && (
          <button onClick={() => onView(order)}
            className="flex-1 py-2 rounded-xl bg-primary/20 border border-primary/30 text-xs font-semibold text-primary hover:bg-primary/30 transition-all">
            Pagar
          </button>
        )}
      </div>
    </div>
  )
}

export function OrdersPage() {
  const { state, dispatch } = useApp()
  const isOwner = state.user?.role === "dueno"
  const [showCreate, setShowCreate] = useState(false)
  const [viewOrder, setViewOrder] = useState<Order | null>(null)
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all")
  const [typeFilter, setTypeFilter] = useState<OrderType | "all">("all")
  const [search, setSearch] = useState("")

  const filtered = useMemo(() => {
    return state.orders.filter(o => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false
      if (typeFilter !== "all" && o.type !== typeFilter) return false
      if (search && !o.orderNumber.includes(search) && !o.customerName?.toLowerCase().includes(search.toLowerCase())) return false
      return true
    })
  }, [state.orders, statusFilter, typeFilter, search])

  const counts = useMemo(() => ({
    pendiente: state.orders.filter(o => o.status === "pendiente").length,
    listo: state.orders.filter(o => o.status === "listo").length,
    entregado: state.orders.filter(o => o.status === "entregado").length,
    pagado: state.orders.filter(o => o.status === "pagado").length,
  }), [state.orders])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">Gestión de Pedidos</h2>
          <p className="text-sm text-muted-foreground">{state.orders.length} pedidos en total</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl gradient-brand text-white text-sm font-semibold hover:opacity-90 transition-all">
          <Plus className="w-4 h-4" />
          Nuevo Pedido
        </button>
      </div>

      {/* Status summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { key: "pendiente", label: "Pendientes", count: counts.pendiente, color: "text-yellow-400", bg: "bg-yellow-400/10" },
          { key: "listo", label: "Listos", count: counts.listo, color: "text-emerald-400", bg: "bg-emerald-400/10" },
          { key: "entregado", label: "Entregados", count: counts.entregado, color: "text-blue-400", bg: "bg-blue-400/10" },
          { key: "pagado", label: "Pagados", count: counts.pagado, color: "text-primary", bg: "bg-primary/10" },
        ].map(s => (
          <button key={s.key}
            onClick={() => setStatusFilter(s.key === statusFilter ? "all" : s.key as OrderStatus)}
            className={`rounded-xl p-4 text-left transition-all border ${
              statusFilter === s.key ? `${s.bg} border-current ${s.color}` : "stat-card border-white/8"
            }`}>
            <div className={`text-2xl font-black ${statusFilter === s.key ? s.color : "text-foreground"}`}>{s.count}</div>
            <div className="text-xs text-muted-foreground">{s.label}</div>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-40">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar pedido..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl glass border border-white/10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50" />
        </div>
        <select value={typeFilter} onChange={e => setTypeFilter(e.target.value as any)}
          className="px-4 py-2.5 rounded-xl glass border border-white/10 text-sm text-foreground bg-transparent focus:outline-none focus:border-primary/50">
          <option value="all">Todos los tipos</option>
          <option value="mesa">Mesa</option>
          <option value="para-llevar">Para llevar</option>
          <option value="domicilio">Domicilio</option>
        </select>
      </div>

      {/* Orders grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <ShoppingCart className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p>No se encontraron pedidos</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(order => (
            <OrderCard key={order.id} order={order} onView={setViewOrder} />
          ))}
        </div>
      )}

      {showCreate && <CreateOrderModal onClose={() => setShowCreate(false)} />}
      {viewOrder && <OrderDetailModal order={viewOrder} onClose={() => setViewOrder(null)} />}
    </div>
  )
}
