"use client"

import { useState, useMemo } from "react"
import { useApp, Order, OrderItem, OrderItemExtra, OrderUnit, formatCurrency, calculateAvailableQuantity } from "@/lib/store"
import { X, Plus, Minus, Search, Clock, ChefHat, ShoppingBag, MapPin, Users } from "lucide-react"

interface CartItem {
  productId: string
  productName: string
  unitPrice: number
  quantity: number
  selectedExtras: OrderItemExtra[]
  units?: OrderUnit[]
}

export function CreateOrderModal({
  onClose,
  orderToEdit,
  editMode,
}: {
  onClose: () => void
  orderToEdit?: Order
  editMode?: "full" | "add-only"
}) {
  const { state, dispatch } = useApp()
  const [step, setStep] = useState<"type" | "items" | "time">("type")
  const [orderType, setOrderType] = useState<"mesa" | "para-llevar" | "domicilio">("mesa")
  const [tableNumber, setTableNumber] = useState("")
  const [customerName, setCustomerName] = useState("")
  const [address, setAddress] = useState("")
  const [cart, setCart] = useState<CartItem[]>([])
  const [estimatedMinutes, setEstimatedMinutes] = useState<number | null>(null)
  const [customMinutes, setCustomMinutes] = useState("")
  const [search, setSearch] = useState("")
  const [expandedProduct, setExpandedProduct] = useState<string | null>(null)

  useState(() => {
    if (orderToEdit) {
      setOrderType(orderToEdit.type)
      setTableNumber(orderToEdit.tableNumber || "")
      setCustomerName(orderToEdit.customerName || "")
      setAddress(orderToEdit.address || "")
      if (editMode === "add-only") return

      setCart(
        orderToEdit.items.map(item => ({
          productId: item.productId,
          productName: item.productName,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          selectedExtras: item.extras || [],
          units: item.units || []
        }))
      )
    }
  })

  const filteredProducts = useMemo(() =>
    state.products.filter(p =>
      p.active && p.name.toLowerCase().includes(search.toLowerCase()) &&
      calculateAvailableQuantity(p, state.ingredients) > 0
    ),
    [state.products, state.ingredients, search]
  )

  const cartTotal = useMemo(() =>
    cart.reduce((sum, item) => {
      const unitExtrasTotal = (item.units || []).reduce(
        (unitSum, unit) => unitSum + unit.extras.reduce((s, e) => s + e.price, 0),
        0
      )
      const legacyExtrasTotal = item.selectedExtras.reduce((s, e) => s + e.price, 0) * item.quantity
      return sum + (item.unitPrice * item.quantity) + unitExtrasTotal + legacyExtrasTotal
    }, 0),
    [cart]
  )

  const addToCart = (productId: string, productName: string, unitPrice: number) => {
    setCart(prev => {
      const existing = prev.find(i => i.productId === productId)
      if (existing) return prev.map(i =>
        i.productId === productId
          ? {
              ...i,
              quantity: i.quantity + 1,
              units: [...(i.units || []), { extras: [] }]
            }
          : i
      )
      return [...prev, {
        productId,
        productName,
        unitPrice,
        quantity: 1,
        selectedExtras: [],
        units: [{ extras: [] }]
      }]
    })
  }

  const removeFromCart = (productId: string) => {
    setCart(prev => {
      const existing = prev.find(i => i.productId === productId)
      if (!existing) return prev

      if (existing.quantity === 1) {
        return prev.filter(i => i.productId !== productId)
      }

      return prev.map(i =>
        i.productId === productId
          ? {
              ...i,
              quantity: i.quantity - 1,
              units: (i.units || []).slice(0, Math.max(0, i.quantity - 1))
            }
          : i
      )
    })
  }

  const toggleExtra = (productId: string, extra: OrderItemExtra, unitIndex?: number) => {
    setCart(prev => prev.map(item => {
      if (item.productId !== productId) return item

      if (unitIndex !== undefined && item.units) {
        const updatedUnits = [...item.units]
        const hasExtra = updatedUnits[unitIndex].extras.some(e => e.extraId === extra.extraId)

        updatedUnits[unitIndex] = {
          ...updatedUnits[unitIndex],
          extras: hasExtra
            ? updatedUnits[unitIndex].extras.filter(e => e.extraId !== extra.extraId)
            : [...updatedUnits[unitIndex].extras, extra]
        }

        return { ...item, units: updatedUnits }
      }

      return item
    }))
  }

  const handleCreate = () => {
    const minutes = estimatedMinutes ?? Number(customMinutes) ?? 15
    const orderItems: OrderItem[] = cart.map(item => {
      const extrasTotal = item.selectedExtras.reduce((s, e) => s + e.price, 0)
      return {
        id: `oi-${Date.now()}-${item.productId}`,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        extras: item.selectedExtras,
        units: item.units,
        subtotal: (item.unitPrice * item.quantity) + ((item.units || []).reduce((s,u)=> s + u.extras.reduce((es,e)=>es+e.price,0),0)),
      }
    })

    const nextNum = String(state.orders.length + 1).padStart(3, "0")
    const order: Order = {
      id: `o-${Date.now()}`,
      orderNumber: nextNum,
      type: orderType,
      status: "pendiente",
      items: orderItems,
      total: cartTotal,
      estimatedMinutes: minutes,
      additionalMinutes: 0,
      createdAt: new Date().toISOString(),
      tableNumber: orderType === "mesa" ? tableNumber : undefined,
      customerName: orderType !== "mesa" ? customerName : undefined,
      address: orderType === "domicilio" ? address : undefined,
    }
    if (orderToEdit) {
      if (editMode === "full") {
        dispatch({
          type: "UPDATE_ORDER",
          payload: {
            ...orderToEdit,
            type: orderType,
            items: orderItems,
            total: cartTotal,
            estimatedMinutes: minutes,
            tableNumber: orderType === "mesa" ? tableNumber : undefined,
            customerName: orderType !== "mesa" ? customerName : undefined,
            address: orderType === "domicilio" ? address : undefined,
          }
        })
      } else {
        const existingIds = new Set(orderToEdit.items.map(i => i.id))

        const newItems = orderItems.filter(i => !existingIds.has(i.id))
        const totalToAdd = newItems.reduce((s, i) => s + i.subtotal, 0)

        dispatch({
          type: "ADD_ITEMS_TO_ORDER",
          payload: {
            orderId: orderToEdit.id,
            items: newItems,
            totalToAdd,
          }
        })
      }
    } else {
      dispatch({ type: "ADD_ORDER", payload: order })
    }

    onClose()
  }

  const canProceed = () => {
    if (step === "type") {
      if (orderType === "mesa" && !tableNumber) return false
      if (orderType !== "mesa" && !customerName) return false
      if (orderType === "domicilio" && !address) return false
      return true
    }
    if (step === "items") return cart.length > 0
    if (step === "time") return estimatedMinutes !== null || Number(customMinutes) > 0
    return false
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-white/10 shadow-2xl overflow-hidden"
        style={{ background: "oklch(0.13 0.008 240)" }}>

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/5">
          <div>
            <h2 className="text-lg font-bold text-foreground">
              {orderToEdit
                ? editMode === "full"
                  ? "Editar Pedido"
                  : "Agregar Productos al Pedido"
                : "Nuevo Pedido"}
            </h2>
            <div className="flex items-center gap-2 mt-1">
              {["Tipo", "Productos", "Tiempo"].map((s, i) => (
                <div key={s} className="flex items-center gap-1">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                    (step === "type" && i === 0) || (step === "items" && i === 1) || (step === "time" && i === 2)
                      ? "gradient-brand text-white"
                      : (i < ["type", "items", "time"].indexOf(step))
                        ? "bg-emerald-500/20 text-emerald-400"
                        : "bg-white/10 text-muted-foreground"
                  }`}>{i + 1}</div>
                  <span className="text-xs text-muted-foreground">{s}</span>
                  {i < 2 && <div className="w-4 h-px bg-white/10" />}
                </div>
              ))}
            </div>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Step 1: Order type */}
          {step === "type" && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                {[
                  { type: "mesa", label: "Mesa", icon: Users, desc: "Pedido en mesa" },
                  { type: "para-llevar", label: "Para llevar", icon: ShoppingBag, desc: "Recogida en local" },
                  { type: "domicilio", label: "Domicilio", icon: MapPin, desc: "Entrega a domicilio" },
                ].map(opt => (
                  <button key={opt.type}
                    onClick={() => setOrderType(opt.type as any)}
                    className={`p-4 rounded-xl border-2 transition-all text-left ${
                      orderType === opt.type ? "border-primary bg-primary/10" : "border-white/10 hover:border-primary/30"
                    }`}>
                    <opt.icon className={`w-5 h-5 mb-2 ${orderType === opt.type ? "text-primary" : "text-muted-foreground"}`} />
                    <div className={`text-sm font-semibold ${orderType === opt.type ? "text-primary" : "text-foreground"}`}>{opt.label}</div>
                    <div className="text-xs text-muted-foreground">{opt.desc}</div>
                  </button>
                ))}
              </div>
              {orderType === "mesa" && (
                <div>
                  <label className="text-xs text-muted-foreground mb-1.5 block">Número de Mesa</label>
                  <input value={tableNumber} onChange={e => setTableNumber(e.target.value)}
                    placeholder="Ej: 5"
                    className="w-full px-4 py-3 rounded-xl glass border border-white/10 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary/50" />
                </div>
              )}
              {orderType !== "mesa" && (
                <div>
                  <label className="text-xs text-muted-foreground mb-1.5 block">Nombre del Cliente</label>
                  <input value={customerName} onChange={e => setCustomerName(e.target.value)}
                    placeholder="Nombre del cliente"
                    className="w-full px-4 py-3 rounded-xl glass border border-white/10 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary/50" />
                </div>
              )}
              {orderType === "domicilio" && (
                <div>
                  <label className="text-xs text-muted-foreground mb-1.5 block">Dirección</label>
                  <input value={address} onChange={e => setAddress(e.target.value)}
                    placeholder="Dirección de entrega"
                    className="w-full px-4 py-3 rounded-xl glass border border-white/10 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary/50" />
                </div>
              )}
            </div>
          )}

          {/* Step 2: Products */}
          {step === "items" && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Buscar producto..."
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl glass border border-white/10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50" />
              </div>

              {filteredProducts.map(product => {
                const cartItem = cart.find(i => i.productId === product.id)
                const baseAvailable = calculateAvailableQuantity(product, state.ingredients)
                const reservedInCart = cartItem?.quantity || 0
                const available = Math.max(0, baseAvailable - reservedInCart)
                const isExpanded = expandedProduct === product.id
                return (
                  <div key={product.id} className="stat-card rounded-xl overflow-hidden">
                    <div className="flex items-center justify-between p-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">{product.name}</span>
                          <span className="text-xs text-muted-foreground">({available} disp.)</span>
                        </div>
                        <span className="text-primary font-bold text-sm">{formatCurrency(product.price)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {product.extras.length > 0 && (
                          <button onClick={() => setExpandedProduct(isExpanded ? null : product.id)}
                            className="text-xs text-primary hover:underline px-2 py-1 rounded-lg glass border border-primary/20">
                            Extras
                          </button>
                        )}
                        {cartItem ? (
                          <div className="flex items-center gap-2 bg-primary/10 rounded-xl px-2 py-1 border border-primary/30">
                            <button onClick={() => removeFromCart(product.id)}
                              className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-primary">
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-sm font-bold text-primary w-5 text-center">{cartItem.quantity}</span>
                            <button onClick={() => addToCart(product.id, product.name, product.price)}
                              className="w-6 h-6 rounded-full gradient-brand flex items-center justify-center text-white">
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <button onClick={() => addToCart(product.id, product.name, product.price)}
                            className="w-8 h-8 rounded-xl gradient-brand flex items-center justify-center text-white hover:opacity-90">
                            <Plus className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    {/* Extras panel */}
                    {isExpanded && cartItem && product.extras.length > 0 && (
                      <div className="px-4 pb-4 border-t border-white/5 pt-3 space-y-3">
                        {(cartItem.units || []).map((unit, unitIndex) => (
                          <div key={unitIndex} className="rounded-xl border border-white/10 p-3">
                            <p className="text-xs font-semibold text-primary mb-2">
                              🍔 Unidad #{unitIndex + 1}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {product.extras.map(extra => {
                                const isSelected = unit.extras.some(e => e.extraId === extra.id)
                                return (
                                  <button
                                    key={`${unitIndex}-${extra.id}`}
                                    onClick={() => toggleExtra(
                                      product.id,
                                      { extraId: extra.id, name: extra.name, price: extra.price },
                                      unitIndex
                                    )}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                                      isSelected
                                        ? "bg-primary/20 border-primary/40 text-primary"
                                        : "glass border-white/10 text-muted-foreground hover:border-primary/20"
                                    }`}>
                                    {extra.name} {extra.price > 0 && `+${formatCurrency(extra.price)}`}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}

              {cart.length > 0 && (
                <div className="glass rounded-xl p-4 border border-primary/20">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-semibold text-foreground">Total del pedido</span>
                    <span className="text-lg font-black text-primary">{formatCurrency(cartTotal)}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 3: Time */}
          {step === "time" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="w-5 h-5 text-primary" />
                <h3 className="text-base font-semibold text-foreground">Tiempo estimado de preparación</h3>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {state.settings.defaultPrepTimes.map(t => (
                  <button key={t}
                    onClick={() => { setEstimatedMinutes(t); setCustomMinutes("") }}
                    className={`py-4 rounded-xl border-2 text-center font-bold transition-all ${
                      estimatedMinutes === t ? "border-primary bg-primary/10 text-primary" : "border-white/10 text-muted-foreground hover:border-primary/30"
                    }`}>
                    <Clock className="w-5 h-5 mx-auto mb-1" />
                    {t} minutos
                  </button>
                ))}
                <button
                  onClick={() => { setEstimatedMinutes(null); }}
                  className={`py-4 rounded-xl border-2 text-center font-bold transition-all ${
                    estimatedMinutes === null ? "border-primary bg-primary/10 text-primary" : "border-white/10 text-muted-foreground hover:border-primary/30"
                  }`}>
                  <ChefHat className="w-5 h-5 mx-auto mb-1" />
                  Personalizado
                </button>
              </div>
              {estimatedMinutes === null && (
                <div>
                  <label className="text-xs text-muted-foreground mb-1.5 block">Tiempo personalizado (minutos)</label>
                  <input type="number" value={customMinutes} onChange={e => setCustomMinutes(e.target.value)}
                    placeholder="Ej: 25"
                    min={1}
                    className="w-full px-4 py-3 rounded-xl glass border border-white/10 text-foreground text-sm focus:outline-none focus:border-primary/50" />
                </div>
              )}
              {/* Summary */}
              <div className="glass rounded-xl p-4 border border-white/10 space-y-2">
                <div className="text-xs text-muted-foreground uppercase tracking-widest mb-2">Resumen del pedido</div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Tipo</span>
                  <span className="text-foreground font-medium capitalize">{orderType.replace("-", " ")}</span>
                </div>
                {orderType === "mesa" && <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Mesa</span>
                  <span className="text-foreground font-medium">{tableNumber}</span>
                </div>}
                {orderType !== "mesa" && <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Cliente</span>
                  <span className="text-foreground font-medium">{customerName}</span>
                </div>}
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Productos</span>
                  <span className="text-foreground font-medium">{cart.reduce((s, i) => s + i.quantity, 0)} items</span>
                </div>
                <div className="flex justify-between text-sm font-bold border-t border-white/5 pt-2 mt-2">
                  <span className="text-foreground">Total</span>
                  <span className="text-primary">{formatCurrency(cartTotal)}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-5 border-t border-white/5">
          <button onClick={() => {
            if (step === "items") setStep("type")
            else if (step === "time") setStep("items")
            else onClose()
          }}
            className="px-5 py-2.5 rounded-xl glass border border-white/10 text-sm text-muted-foreground hover:text-foreground transition-all">
            {step === "type" ? "Cancelar" : "Atrás"}
          </button>
          <button
            onClick={() => {
              if (step === "type") setStep("items")
              else if (step === "items") setStep("time")
              else handleCreate()
            }}
            disabled={!canProceed()}
            className="px-6 py-2.5 rounded-xl gradient-brand text-white text-sm font-bold disabled:opacity-40 transition-all hover:opacity-90">
            {step === "time" ? (orderToEdit ? "Guardar Cambios" : "Crear Pedido") : "Siguiente"}
          </button>
        </div>
      </div>
    </div>
  )
}