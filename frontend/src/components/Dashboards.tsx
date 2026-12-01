import React, { useEffect, useRef, useState } from "react";
import type { CustomSpecs, Order } from "../types/domain";
import { resumoDosItens } from "../utils/orderItems";
import { useAuth } from "../contexts/AuthContext";
import { useOrder } from "../contexts/OrderContext";
import { roleKey, useTranslation } from "../contexts/LanguageContext";
import { dimensions, label, silhouettes } from "../eyewear/config";
import { normalizeArtwork } from "../eyewear/artwork";
import { normalizeSurfacePattern } from "../eyewear/patterns";
import { formatMoney } from "../utils/money";
import { nextStatuses } from "../utils/orderStatus";
import { ShoppingBag, Users, Building, ShieldCheck, DollarSign, Clock, Settings } from "lucide-react";
import { BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

// ID-02: a API identifica pedidos só pelo publicId (UUID). O painel mostra
// um número curto derivado dele, em vez do id sequencial que deixou de vir.
const orderNumber = (order: { publicId?: string }) => String(order.publicId ?? "").slice(0, 8).toUpperCase();

const STATUS_COLORS: Readonly<Record<string, string>> = {
  "Queued": "#eab308",
  "In production": "#3b82f6",
  "Delivered": "#22c55e",
  "Pending Payment": "#ef4444"
};
const STATUS_KEYS = new Map([
  ["Queued", "dash-status-queued"], ["In production", "dash-status-production"],
  ["Delivered", "dash-status-delivered"], ["Pending Payment", "dash-status-pending"],
  ["Cancelled", "dash-status-cancelled"],
]);
const statusLabel = (status: string, t: (key: string) => string) => t(STATUS_KEYS.get(status) ?? "dash-status-unknown");

const filterOrdersByTime = (orders: Order[], timeRange: string) => {
  if (timeRange === "total") return orders;
  const now = new Date();
  const todayStr = now.toISOString().split("T")[0]; // YYYY-MM-DD
  const currentMonthStr = todayStr.substring(0, 7); // YYYY-MM
  const currentYearStr = todayStr.substring(0, 4); // YYYY

  return orders.filter(o => {
    let d = o.createdAt;
    if (!d) return true;

    // Convert '2026-05-27T00:00:00.000Z' to '2026-05-27'
    d = d.split("T")[0];

    if (timeRange === "day") return d === todayStr;
    if (timeRange === "month") return d.startsWith(currentMonthStr);
    if (timeRange === "year") return d.startsWith(currentYearStr);
    return true;
  });
};

const getDeliveryStatus = (status: string, t: (key: string) => string) => {
  if (status === "Delivered") return { color: "#22c55e", label: statusLabel(status, t) };
  if (status === "Cancelled") return { color: "#ef4444", label: statusLabel(status, t) };
  return { color: "#a6a9ad", label: t("dash-unset-deadline") };
};

const OrderSpecifications = ({ specs }: { specs: CustomSpecs }) => {
  const { t, language } = useTranslation();
  const pattern = normalizeSurfacePattern(specs.surfacePattern);
  const layerCount = normalizeArtwork(specs.artwork).layers.length;
  const frame = specs.frontModel ?? specs.model ?? specs.shape;
  const frameDimensions = silhouettes.find(model => model === frame);
  const measures = frameDimensions && dimensions[frameDimensions];
  const fields = [
    ["frontModel", frame],
    ["frameMaterial", specs.frameMaterial ?? specs.material],
    ["frameProfile", specs.frameProfile ?? specs.profile],
    ["color", specs.color], ["finish", specs.finish],
    ["templeModel", specs.templeModel ?? specs.templeStyle],
    ["hingeMaterial", specs.hingeMaterial],
    ["templeTipMaterial", specs.templeTipMaterial],
    ["nosePadMaterial", specs.nosePadMaterial],
    ["lensMaterial", specs.lensMaterial],
    ["isSunglasses", specs.isSunglasses],
    ["lensTreatments", Array.isArray(specs.lensTreatments)
      ? specs.lensTreatments.map(treatment => label(treatment, language)).join(", ") || t("dash-no-treatments")
      : specs.antiReflective ? label("anti_reflective", language) : undefined],
    ["quantity", (specs as { quantity?: number }).quantity],
    ["measurements", measures ? `${measures.lensWidth} / ${measures.bridge} / ${measures.temple} mm` : undefined],
    ["surfacePattern", pattern.style !== "none" ? t(`pattern-${pattern.style}`) : undefined],
    ["artwork", layerCount > 0 ? `${layerCount} · ${t("dash-artwork-review")}` : undefined],
  ].filter(([, value]) => typeof value === "string" || typeof value === "boolean" || typeof value === "number");

  return (
    <>
          {fields.length === 0 ? <p>{t("dash-no-specs")}</p> : (
            <dl style={{ margin: 0 }}>
              {fields.map(([key, value]) => (
                <div key={String(key)} style={{ display: "flex", gap: 8, justifyContent: "space-between", padding: "8px 0", overflowWrap: "anywhere" }}>
                  <dt>{t(`dash-spec-${key}`)}</dt>
                  <dd style={{ margin: 0, textAlign: "right" }}>
                    {typeof value === "boolean" ? t(value ? "dash-yes" : "dash-no") : label(String(value), language)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
    </>
  );
};

const OrderDetailsModal = ({ order, role, onClose, onUpdateStatus }: {
  order: Order | null;
  role: string;
  onClose: () => void;
  onUpdateStatus: (publicId: string, status: string, version?: number) => Promise<void>;
}) => {
  const { t, language } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [updating, setUpdating] = useState(false);
  useEffect(() => {
    const element = dialog.current;
    if (!element || !order) return;
    if (typeof element.showModal === "function") {
      element.showModal();
      return () => element.close();
    }
    element.setAttribute("open", "");
  }, [order]);
  if (!order) return null;
  const items = order.items || [];
  const statuses = nextStatuses(order.status, role);
  return (
    <dialog ref={dialog} className="premium-glass-card order-spec-dialog" aria-labelledby="order-spec-heading"
      onCancel={event => { event.preventDefault(); onClose(); }}
      style={{ width: "min(92vw, 500px)", maxHeight: "92dvh", borderRadius: 16, padding: 0, color: "var(--text-color)" }}>
        <div style={{ padding: "24px", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
          <h3 id="order-spec-heading" style={{ margin: 0, fontSize: "20px" }}>{t("dash-order-details")}{orderNumber(order)}</h3>
          <p style={{ margin: "5px 0 0", color: "var(--color-hint)", fontSize: "14px" }}>{resumoDosItens(order)} {t("dash-customer-prefix")} {order.customerName}</p>
          <p>{statusLabel(order.status, t)} · {formatMoney(Number(order.total), language)}</p>
        </div>
        <div style={{ padding: "24px" }}>
          <h4 style={{ color: "var(--primary-accent)", marginTop: 0 }}>{t("dash-specs")}</h4>
          {items.length === 0 ? <OrderSpecifications specs={order.customSpecs || {}} /> : items.map(item => (
            <section key={item.publicId} aria-label={item.productName} style={{ marginBottom: 20 }}>
              <h5 style={{ margin: "0 0 8px", fontSize: 16 }}>{item.productName}</h5>
              <p>{t("dash-item-quantity")}: {item.quantity}</p>
              <OrderSpecifications specs={item.customSpecs} />
            </section>
          ))}
        </div>
        <div style={{ padding: "20px", borderTop: "1px solid rgba(255,255,255,0.05)", display: "flex", justifyContent: "flex-end", flexWrap: "wrap", gap: 8 }}>
          {statuses.length === 0 && <p style={{ width: "100%", margin: 0 }}>{t("dash-no-status-change")}</p>}
          {statuses.map(status => (
            <button key={status} type="button" className="btn" disabled={updating} onClick={async () => {
              setUpdating(true);
              try {
                await onUpdateStatus(order.publicId, status, order.version);
                onClose();
              } finally {
                setUpdating(false);
              }
            }}>{t("dash-change-status")} · {statusLabel(status, t)}</button>
          ))}
          <button type="button" className="premium-button" onClick={onClose}>{t("dash-close")}</button>
        </div>
    </dialog>
  );
};

export function FactoryDashboard() {
  const { session } = useAuth();
  const { orders, updateOrderStatus } = useOrder();
  const { t, language } = useTranslation();

  const [timeRange, setTimeRange] = useState("total");
  const [selectedOrderDetails, setSelectedOrderDetails] = useState<Order | null>(null);
  const [orderError, setOrderError] = useState("");

  if (!session || session.role !== "factory") {
    return <p>{t("dash-access-denied")}</p>;
  }

  const allFactoryOrders = orders.filter((o) => o.factoryPublicId && o.factoryPublicId === session.publicId);
  const factoryOrders = filterOrdersByTime(allFactoryOrders, timeRange);

  const handleStatusChange = async (orderId: string, newStatus: string, version?: number) => {
    setOrderError("");
    const result = await updateOrderStatus(orderId, newStatus, version);
    if (result.ok === false) setOrderError(result.error);
  };

  // 1. Calculate Summary Stats
  const totalRevenue = factoryOrders.reduce((sum, order) => sum + Number(order.total), 0);
  const totalOrders = factoryOrders.length;
  const avgTicket = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  // 2. Calculate Pie Chart (Status Distribution)
  const statusCount: Record<string, number> = { Queued: 0, "In production": 0, Delivered: 0, "Pending Payment": 0 };
  factoryOrders.forEach((o) => {
    if (Object.hasOwn(statusCount, o.status)) statusCount[o.status]++;
  });
  const pieData = Object.keys(statusCount).map((key) => ({
    name: statusLabel(key, t),
    status: key,
    value: statusCount[key]
  })).filter(d => d.value > 0);
  const COLORS = ["#eab308", "#3b82f6", "#22c55e", "#ef4444"];

  // 3. Calculate Area Chart (Revenue over time)
  const dateMap: Record<string, number> = Object.create(null);
  factoryOrders.forEach(o => {
    const d = o.createdAt ? o.createdAt.split("T")[0] : t("dash-recent");
    if (!dateMap[d]) dateMap[d] = 0;
    dateMap[d] += Number(o.total);
  });
  const areaData = Object.keys(dateMap).map(d => ({
    date: d,
    revenue: dateMap[d]
  })).sort((a,b) => a.date.localeCompare(b.date));

  return (
    <div className="factory-dashboard-container" style={{ padding: "40px 20px", maxWidth: "1200px", margin: "0 auto" }}>
      {orderError && <p role="alert">{orderError}</p>}
      <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginBottom: "10px" }}>
        <select value={timeRange} onChange={(e) => setTimeRange(e.target.value)} className="premium-select" style={{ padding: "8px 12px", borderRadius: "6px" }}>
          <option value="total">{t("dash-period-total")}</option>
          <option value="year">{t("dash-period-year")}</option>
          <option value="month">{t("dash-period-month")}</option>
          <option value="day">{t("dash-period-day")}</option>
        </select>
      </div>

      <header className="dashboard-header" style={{ marginBottom: "30px" }}>
        <span className="eyebrow" style={{ color: "var(--primary-accent)", fontSize: "12px", textTransform: "uppercase", letterSpacing: "1px" }}>
          {t("dash-factory-eyebrow")}
        </span>
        <h1 style={{ fontSize: "32px", margin: "8px 0" }} id="factoryTitle">
          {t("dash-factory-title").replace("{factory}", () => session.factoryName || t("dash-factory"))}
        </h1>
        <p style={{ color: "var(--color-hint)" }}>{t("dash-factory-intro")}</p>
      </header>

      {/* Summary Cards */}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "20px", marginBottom: "40px" }}>
        <div className="premium-glass-card" style={{ padding: "24px", borderRadius: "8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <span style={{ fontSize: "14px", color: "var(--color-hint)" }}>{t("dash-revenue")}</span>
            <strong style={{ display: "block", fontSize: "32px", fontWeight: "700" }}>{formatMoney(totalRevenue, language)}</strong>
          </div>
          <div style={{ padding: "12px", borderRadius: "8px", backgroundColor: "rgba(16, 185, 129, 0.1)", color: "#10b981" }}>
            <DollarSign size={28} />
          </div>
        </div>

        <div className="premium-glass-card" style={{ padding: "24px", borderRadius: "8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <span style={{ fontSize: "14px", color: "var(--color-hint)" }}>{t("dash-production-count")}</span>
            <strong style={{ display: "block", fontSize: "32px", fontWeight: "700" }}>{totalOrders}</strong>
          </div>
          <div style={{ padding: "12px", borderRadius: "8px", backgroundColor: "rgba(99, 102, 241, 0.1)", color: "#6366f1" }}>
            <ShoppingBag size={28} />
          </div>
        </div>

        <div className="premium-glass-card" style={{ padding: "24px", borderRadius: "8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <span style={{ fontSize: "14px", color: "var(--color-hint)" }}>{t("dash-average-ticket")}</span>
            <strong style={{ display: "block", fontSize: "32px", fontWeight: "700" }}>{formatMoney(avgTicket, language)}</strong>
          </div>
          <div style={{ padding: "12px", borderRadius: "8px", backgroundColor: "rgba(234, 179, 8, 0.1)", color: "#eab308" }}>
            <DollarSign size={28} />
          </div>
        </div>
      </section>

      {/* Analytics Charts */}
      <section style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "20px", marginBottom: "40px" }}>
        <div className="premium-glass-card" style={{ padding: "24px", borderRadius: "8px" }}>
          <h2 style={{ fontSize: "16px", marginBottom: "20px", color: "var(--color-hint)" }}>{t("dash-sales-performance")}</h2>
          <div style={{ height: "300px", width: "100%" }}>
            <ResponsiveContainer>
              <AreaChart data={areaData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="date" stroke="var(--color-hint)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--color-hint)" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip formatter={value => formatMoney(Number(value), language)} contentStyle={{ backgroundColor: "rgba(10, 10, 15, 0.9)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", color: "#fff" }} />
                <Area type="monotone" dataKey="revenue" name={t("dash-revenue")} stroke="#10b981" fillOpacity={1} fill="url(#colorRev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="premium-glass-card" style={{ padding: "24px", borderRadius: "8px" }}>
          <h2 style={{ fontSize: "16px", marginBottom: "20px", color: "var(--color-hint)" }}>{t("dash-status-distribution")}</h2>
          <div style={{ height: "300px", width: "100%" }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry.status] || "#8884d8"} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: "rgba(10, 10, 15, 0.9)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", color: "#fff" }} />
                <Legend wrapperStyle={{ color: "var(--text-color)", fontSize: "12px" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Orders Table */}
      <section className="dashboard-content premium-glass-card" style={{ borderRadius: "8px", padding: "24px", overflowX: "auto" }}>
        <h2 style={{ fontSize: "18px", marginBottom: "20px" }}>{t("dash-production-queue")}</h2>
        <table className="dashboard-table premium-table" style={{ width: "100%", minWidth: "800px" }}>
          <thead>
            <tr style={{ textAlign: "left" }}>
              <th>{t("dash-order-id")}</th>
              <th>{t("dash-customer-name")}</th>
              <th>{t("dash-product-name")}</th>
              <th>{t("dash-deadline")}</th>
              <th>{t("dash-status")}</th>
              <th>{t("dash-total")}</th>
              <th>{t("dash-order-actions")}</th>
            </tr>
          </thead>
          <tbody id="factoryOrdersBody">
            {factoryOrders.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: "40px", textAlign: "center", color: "var(--color-hint)" }}>
                  {t("dash-factory-empty")}
                </td>
              </tr>
            ) : (
              factoryOrders.map((order) => {
                const delivery = getDeliveryStatus(order.status, t);
                return (
                <tr key={order.publicId} className="hoverable-row">
                  <td style={{ fontWeight: "600" }}>{orderNumber(order)}</td>
                  <td>{order.customerName}</td>
                  <td>{resumoDosItens(order)}</td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ width: 8, height: 8, borderRadius: "50%", backgroundColor: delivery.color }}></span>
                      <span style={{ fontSize: "12px", color: "var(--color-hint)" }}>{delivery.label}</span>
                    </div>
                  </td>
                  <td>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "4px 8px",
                        borderRadius: "4px",
                        fontSize: "11px",
                        fontWeight: "600",
                        textTransform: "uppercase",
                        backgroundColor:
                          order.status === "Delivered"
                            ? "rgba(34, 197, 94, 0.1)"
                            : order.status === "In production"
                            ? "rgba(59, 130, 246, 0.1)"
                            : "rgba(234, 179, 8, 0.1)",
                        color:
                          order.status === "Delivered"
                            ? "#22c55e"
                            : order.status === "In production"
                            ? "#3b82f6"
                            : "#eab308"
                      }}
                    >
                      {statusLabel(order.status, t)}
                    </span>
                  </td>
                  <td>{formatMoney(Number(order.total), language)}</td>
                  <td><button type="button" className="btn" onClick={() => setSelectedOrderDetails(order)}
                    aria-label={t("dash-view-details") + " · " + orderNumber(order)}>{t("dash-view-details")}</button></td>
                </tr>
              )})
            )}
          </tbody>
        </table>
      </section>

      <OrderDetailsModal order={selectedOrderDetails} role={session.role} onUpdateStatus={handleStatusChange} onClose={() => setSelectedOrderDetails(null)} />
    </div>
  );
}

export function StaffDashboard() {
  const { t, language } = useTranslation();
  const { session, users } = useAuth();
  const { orders: allStaffOrders, updateOrderStatus } = useOrder();

  const [timeRange, setTimeRange] = useState("total");
  const [selectedOrderDetails, setSelectedOrderDetails] = useState<Order | null>(null);
  const [orderError, setOrderError] = useState("");

  if (!session || session.role !== "staff") {
    return <p>{t("dash-access-denied")}</p>;
  }

  const orders = filterOrdersByTime(allStaffOrders, timeRange);

  const handleStatusChange = async (orderId: string, newStatus: string, version?: number) => {
    setOrderError("");
    const result = await updateOrderStatus(orderId, newStatus, version);
    if (result.ok === false) setOrderError(result.error);
  };

  const clientsCount = users.filter((u) => u.role === "client").length;
  const factoriesCount = users.filter((u) => u.role === "factory").length;
  const staffCount = users.filter((u) => u.role === "staff").length;

  // Analytics Calculations
  const totalRevenue = orders.reduce((sum, order) => sum + Number(order.total), 0);

  const statusCount: Record<string, number> = { Queued: 0, "In production": 0, Delivered: 0, "Pending Payment": 0 };
  orders.forEach((o) => {
    if (Object.hasOwn(statusCount, o.status)) statusCount[o.status]++;
  });

  const pieData = Object.keys(statusCount).map((key) => ({
    name: statusLabel(key, t),
    status: key,
    value: statusCount[key]
  })).filter(d => d.value > 0);

  const factoryMap: Record<string, number> = Object.create(null);
  orders.forEach((o) => {
    const fname = o.factoryName || t("dash-unknown-factory");
    if (!factoryMap[fname]) factoryMap[fname] = 0;
    factoryMap[fname] += Number(o.total);
  });
  const barData = Object.keys(factoryMap).map((key) => ({
    name: key,
    revenue: Number(factoryMap[key].toFixed(2))
  }));

  return (
    <div className="staff-dashboard-container" style={{ padding: "40px 20px", maxWidth: "1200px", margin: "0 auto" }}>
      {orderError && <p role="alert">{orderError}</p>}
      <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginBottom: "10px" }}>
        <select value={timeRange} onChange={(e) => setTimeRange(e.target.value)} className="premium-select" style={{ padding: "8px 12px", borderRadius: "6px" }}>
          <option value="total">{t("dash-period-total")}</option>
          <option value="year">{t("dash-period-year")}</option>
          <option value="month">{t("dash-period-month")}</option>
          <option value="day">{t("dash-period-day")}</option>
        </select>
      </div>

      <header className="dashboard-header" style={{ marginBottom: "35px" }}>
        <span className="eyebrow" style={{ color: "var(--primary-accent)", fontSize: "12px", textTransform: "uppercase", letterSpacing: "1px" }}>
          {t("dash-staff-eyebrow")}
        </span>
        <h1 style={{ fontSize: "32px", margin: "8px 0" }}>{t("dash-staff-title")}</h1>
        <p style={{ color: "var(--color-hint)" }}>{t("dash-staff-intro")}</p>
      </header>

      {/* Summary Stats Widgets */}
      <section
        className="summary-stats-grid"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "20px",
          marginBottom: "40px"
        }}
        id="staffSummary"
      >
        <div
          className="summary-card premium-glass-card"
          style={{
            padding: "20px",
            borderRadius: "8px",
            display: "flex",
            alignItems: "center",
            gap: "16px"
          }}
        >
          <div style={{ padding: "10px", borderRadius: "6px", backgroundColor: "rgba(16, 185, 129, 0.1)", color: "#10b981" }}>
            <DollarSign size={24} />
          </div>
          <div>
            <strong style={{ display: "block", fontSize: "28px", fontWeight: "700" }}>{formatMoney(totalRevenue, language)}</strong>
            <span style={{ fontSize: "13px", color: "var(--color-hint)" }}>{t("dash-revenue")}</span>
          </div>
        </div>

        <div
          className="summary-card premium-glass-card"
          style={{
            padding: "20px",
            borderRadius: "8px",
            display: "flex",
            alignItems: "center",
            gap: "16px"
          }}
        >
          <div style={{ padding: "10px", borderRadius: "6px", backgroundColor: "rgba(99, 102, 241, 0.1)", color: "#6366f1" }}>
            <ShoppingBag size={24} />
          </div>
          <div>
            <strong style={{ display: "block", fontSize: "28px", fontWeight: "700" }}>{orders.length}</strong>
            <span style={{ fontSize: "13px", color: "var(--color-hint)" }}>{t("dash-order-count")}</span>
          </div>
        </div>

        <div
          className="summary-card premium-glass-card"
          style={{
            padding: "20px",
            borderRadius: "8px",
            display: "flex",
            alignItems: "center",
            gap: "16px"
          }}
        >
          <div style={{ padding: "10px", borderRadius: "6px", backgroundColor: "rgba(34, 197, 94, 0.1)", color: "#22c55e" }}>
            <Users size={24} />
          </div>
          <div>
            <strong style={{ display: "block", fontSize: "28px", fontWeight: "700" }}>{clientsCount}</strong>
            <span style={{ fontSize: "13px", color: "var(--color-hint)" }}>{t("dash-clients")}</span>
          </div>
        </div>

        <div
          className="summary-card premium-glass-card"
          style={{
            padding: "20px",
            borderRadius: "8px",
            display: "flex",
            alignItems: "center",
            gap: "16px"
          }}
        >
          <div style={{ padding: "10px", borderRadius: "6px", backgroundColor: "rgba(234, 179, 8, 0.1)", color: "#eab308" }}>
            <Building size={24} />
          </div>
          <div>
            <strong style={{ display: "block", fontSize: "28px", fontWeight: "700" }}>{factoriesCount}</strong>
            <span style={{ fontSize: "13px", color: "var(--color-hint)" }}>{t("dash-factories")}</span>
          </div>
        </div>

        <div
          className="summary-card premium-glass-card"
          style={{
            padding: "20px",
            borderRadius: "8px",
            display: "flex",
            alignItems: "center",
            gap: "16px"
          }}
        >
          <div style={{ padding: "10px", borderRadius: "6px", backgroundColor: "rgba(236, 72, 153, 0.1)", color: "#ec4899" }}>
            <ShieldCheck size={24} />
          </div>
          <div>
            <strong style={{ display: "block", fontSize: "28px", fontWeight: "700" }}>{staffCount}</strong>
            <span style={{ fontSize: "13px", color: "var(--color-hint)" }}>{t("dash-staff")}</span>
          </div>
        </div>
      </section>

      {/* Analytics Charts Section */}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(400px, 1fr))", gap: "20px", marginBottom: "40px" }}>
        <div className="premium-glass-card" style={{ padding: "20px", borderRadius: "8px" }}>
          <h2 style={{ fontSize: "18px", marginBottom: "20px" }}>{t("dash-revenue-by-factory")}</h2>
          <div style={{ height: "300px", width: "100%" }}>
            <ResponsiveContainer>
              <BarChart data={barData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis dataKey="name" stroke="var(--text-color)" fontSize={12} />
                <YAxis stroke="var(--text-color)" fontSize={12} />
                <Tooltip formatter={value => formatMoney(Number(value), language)} contentStyle={{ backgroundColor: "rgba(10, 10, 15, 0.9)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", color: "#fff" }} />
                <Bar dataKey="revenue" name={t("dash-revenue")} fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="premium-glass-card" style={{ padding: "20px", borderRadius: "8px" }}>
          <h2 style={{ fontSize: "18px", marginBottom: "20px" }}>{t("dash-status-distribution")}</h2>
          <div style={{ height: "300px", width: "100%" }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={70} outerRadius={100} paddingAngle={5} dataKey="value" stroke="none">
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry.status] || "#8884d8"} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: "rgba(10, 10, 15, 0.9)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", color: "#fff" }} />
                <Legend wrapperStyle={{ color: "var(--text-color)", fontSize: "12px" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Grid of Tables */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "40px" }}>

        {/* Table 1: Orders */}
        <section className="premium-glass-card" style={{ borderRadius: "8px", padding: "20px" }}>
          <h2 style={{ fontSize: "18px", marginBottom: "16px" }}>{t("dash-platform-orders")}</h2>
          <div style={{ overflowX: "auto" }}>
            <table className="dashboard-table premium-table" style={{ width: "100%", minWidth: "700px" }}>
              <thead>
                <tr style={{ textAlign: "left" }}>
                  <th>{t("dash-order-id")}</th>
                  <th>{t("dash-client")}</th>
                  <th>{t("dash-product")}</th>
                  <th>{t("dash-factory")}</th>
                  <th>{t("dash-deadline")}</th>
                  <th>{t("dash-status")}</th>
                  <th>{t("dash-total")}</th>
              <th>{t("dash-order-actions")}</th>
                </tr>
              </thead>
              <tbody id="staffOrdersBody">
                {orders.map((order) => {
                  const delivery = getDeliveryStatus(order.status, t);
                  return (
                  <tr key={order.publicId} className="hoverable-row">
                    <td style={{ fontWeight: "600" }}>{orderNumber(order)}</td>
                    <td>{order.customerName}</td>
                    <td>{resumoDosItens(order)}</td>
                    <td>{order.factoryName}</td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", backgroundColor: delivery.color }}></span>
                        <span style={{ fontSize: "12px", color: "var(--color-hint)" }}>{delivery.label}</span>
                      </div>
                    </td>
                    <td>
                      <span
                        style={{
                          display: "inline-block",
                          padding: "3px 6px",
                          borderRadius: "4px",
                          fontSize: "11px",
                          fontWeight: "600",
                          backgroundColor:
                            order.status === "Delivered"
                              ? "rgba(34, 197, 94, 0.1)"
                              : order.status === "In production"
                              ? "rgba(59, 130, 246, 0.1)"
                              : "rgba(234, 179, 8, 0.1)",
                          color:
                            order.status === "Delivered"
                              ? "#22c55e"
                              : order.status === "In production"
                              ? "#3b82f6"
                              : "#eab308"
                        }}
                      >
                        {statusLabel(order.status, t)}
                      </span>
                    </td>
                    <td>{formatMoney(Number(order.total), language)}</td>
                  <td><button type="button" className="btn" onClick={() => setSelectedOrderDetails(order)}
                    aria-label={t("dash-view-details") + " · " + orderNumber(order)}>{t("dash-view-details")}</button></td>
                  </tr>
                )})}
              </tbody>
            </table>
          </div>
        </section>

        {/* Table 2: Users */}
        <section className="premium-glass-card" style={{ borderRadius: "8px", padding: "20px" }}>
          <h2 style={{ fontSize: "18px", marginBottom: "16px" }}>{t("dash-platform-users")}</h2>
          <div style={{ overflowX: "auto" }}>
            <table className="dashboard-table premium-table" style={{ width: "100%", minWidth: "700px" }}>
              <thead>
                <tr style={{ textAlign: "left" }}>
                  <th>{t("dash-name")}</th>
                  <th>{t("dash-email")}</th>
                  <th>{t("dash-role")}</th>
                  <th>{t("dash-factory-affiliation")}</th>
                </tr>
              </thead>
              <tbody id="staffUsersBody">
                {users.map((user) => (
                  <tr key={user.publicId}>
                    <td style={{ fontWeight: "600" }}>{user.name}</td>
                    <td>{user.email}</td>
                    <td>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: "700",
                          textTransform: "uppercase",
                          color:
                            user.role === "staff"
                              ? "#ec4899"
                              : user.role === "factory"
                              ? "#eab308"
                              : "#22c55e"
                        }}
                      >
                        {t(roleKey(user.role))}
                      </span>
                    </td>
                    <td>{user.factoryName || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <OrderDetailsModal order={selectedOrderDetails} role={session.role} onUpdateStatus={handleStatusChange} onClose={() => setSelectedOrderDetails(null)} />
    </div>
  );
}
