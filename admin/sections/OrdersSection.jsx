import { useEffect, useMemo, useState } from "react";
import FilterPills from "../components/FilterPills";
import SearchInput from "../components/SearchInput";
import StatusSelect from "../components/StatusSelect";
import { createPortal } from 'react-dom';
import PageHeader from "../components/PageHeader";
import { STATUS_STYLES } from "../data/adminData";
import { initials, inr } from "../utils";
import { useToast } from "../components/Toast";
import OrderDetailsModal from "../components/OrderDetailsModal";

const iconBtn =
  "rounded-lg bg-surface-container-low p-1.5 text-on-surface-variant transition-all hover:bg-surface-container hover:text-on-surface active:scale-90 cursor-pointer";
const textBtn =
  "rounded-lg bg-surface-container-low px-2.5 py-1.5 font-label-sm text-label-sm font-semibold text-on-surface transition-all hover:bg-surface-container active:scale-95 cursor-pointer";

export default function OrdersSection({ data, telemetry, externalQuery, standalone }) {
  const notify = useToast();
  const { orders, riders, changeOrderStatus, cancelOrder, assignOrderToRider } = data;
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [spin, setSpin] = useState(0);
  const [selectedRiders, setSelectedRiders] = useState({});
  const [assigningOrders, setAssigningOrders] = useState({});
  const [detailOrder, setDetailOrder] = useState(null);

  // Header ke global search se aaya query
  useEffect(() => {
    if (externalQuery != null) setQuery(externalQuery);
  }, [externalQuery]);

  const riderOf = (o) => riders.find((r) => r.id === o.riderId);

  const pills = useMemo(() => {
    const count = (s) => orders.filter((o) => o.status === s).length;
    return [
      { value: "all", label: "All", count: orders.length },
      { value: "pending", label: "Pending", count: count("pending") },
      { value: "packing", label: "Packing", count: count("packing") },
      { value: "in-transit", label: "Out for Delivery", count: count("in-transit") },
      { value: "delivered", label: "Delivered", count: count("delivered") },
      { value: "cancelled", label: "Cancelled", count: count("cancelled") },
    ];
  }, [orders]);

  const visible = useMemo(() => {
    const q = query.toLowerCase().trim();
    return orders.filter((o) => {
      if (filter !== "all" && o.status !== filter) return false;
      if (!q) return true;
      const hay = `${o.id} ${o.customer.name} ${o.customer.phone} ${riderOf(o)?.name || ""}`.toLowerCase();
      return hay.includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, riders, filter, query]);

  const refresh = () => {
    telemetry.refresh();
    setSpin((s) => s + 1);
    notify("Orders queue synced with Dark Stores.", "sync");
  };

  return (
    <div className="flex w-full flex-col">
      {standalone && (
        <PageHeader
          eyebrow="Dispatch"
          title="Orders Management"
          description="Track every order from payment to doorstep and update its status in one click."
        />
      )}

      {/* Filters */}
      <div className="mb-space-md flex flex-col items-stretch justify-between gap-space-md rounded-2xl bg-surface-container-lowest p-space-md shadow-sm lg:flex-row lg:items-center">
        <FilterPills pills={pills} active={filter} onChange={setFilter} />
        <div className="flex items-center gap-2">
          <SearchInput value={query} onChange={setQuery} placeholder="Order ID, Customer, or Rider..." />
          <button type="button" onClick={refresh} title="Refresh Feed" aria-label="Refresh feed" className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface cursor-pointer">
            <span key={spin} className={`material-symbols-outlined text-[18px] ${spin ? "spin-once" : ""}`}>sync</span>
          </button>
        </div>
      </div>



      {showCancelModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 px-4 backdrop-blur-sm backdrop-in"
            onClick={() => setShowCancelModal(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Cancel Order"
              className="zoom-in flex w-full max-w-[320px] flex-col items-center rounded-2xl bg-white p-5 text-center shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500">
                <svg
                  className="h-6 w-6 fill-none stroke-current"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  viewBox="0 0 24 24"
                >
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  <line x1="10" y1="11" x2="10" y2="17" />
                  <line x1="14" y1="11" x2="14" y2="17" />
                </svg>

              </div>
              <h3 className="text-[18px] font-bold text-gray-900">Cancel Order?</h3>
              <p className="mb-6 mt-1 text-[13px] text-gray-500">Are you sure you want to cancel this order?</p>
              <div className="flex w-full gap-3">
                <button
                  onClick={() => setShowCancelModal(false)}
                  className="flex-1 rounded-xl bg-gray-100 py-2.5 text-[14px] font-semibold text-gray-700 transition-transform active:scale-95"
                >
                  Cancel
                </button>
                <button
                  onClick={() => cancelOrder(o.id)}
                  className="flex-1 rounded-xl bg-red-500 py-2.5 text-[14px] font-semibold text-white shadow-sm transition-transform active:scale-95"
                >
                  Yes, Cancel Order
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}.

      {/* Table */}
      <div className="overflow-visible rounded-2xl bg-surface-container-lowest shadow-sm">
        <div className="overflow-x-auto overflow-y-visible">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-surface-container-low/70 font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">
                {["Order ID & Time", "Customer Details", "Basket Items", "Total / Payment", "Dispatch Status", "Assigned Rider", "Quick Actions"].map((h, i) => (
                  <th key={h} className={`px-space-md py-3.5 font-bold ${i === 6 ? "text-right" : ""}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody key={`${filter}-${query}`} className="divide-y divide-surface-container font-body-sm text-body-sm text-on-surface">
              {visible.map((o, i) => {
                const rider = riderOf(o);
                const cancelled = o.status === "cancelled";
                return (
                  <tr key={o.id} style={{ animationDelay: `${Math.min(i, 10) * 45}ms` }} className="row-in transition-colors hover:bg-surface-container-low/40">
                    <td className="whitespace-nowrap px-space-md py-4">
                      <div className="flex items-center gap-2">
                        <span className="font-label-md text-label-md font-bold">#{o.id}</span>
                        {o.type === "Express" && <span className="h-2 w-2 rounded-full bg-tertiary" title="Express 10-Min Priority" />}
                      </div>
                      <div className="mt-0.5 font-label-sm text-label-sm text-on-surface-variant">{o.mins} mins ago • {o.type}</div>
                    </td>

                    <td className="px-space-md py-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-label-md text-label-md font-bold">{o.customer.name}</span>
                        {o.customer.gold && <span className="rounded bg-primary-fixed px-1.5 font-label-sm text-label-sm font-bold text-on-primary-fixed-variant">GOLD</span>}
                      </div>
                      <div className="font-label-sm text-label-sm text-on-surface-variant">{o.customer.phone}</div>
                      <div className="max-w-[180px] truncate font-label-sm text-label-sm text-on-surface-variant">{o.customer.address}</div>
                    </td>

                    <td className="px-space-md py-4">
                      <span className="mb-1 inline-block rounded-md bg-surface-container px-2 py-0.5 font-label-sm text-label-sm font-semibold text-on-surface-variant">{o.items} Items</span>
                      <div className="max-w-[200px] truncate font-label-sm text-label-sm text-on-surface-variant" title={o.summary}>{o.summary}</div>
                    </td>

                    <td className="whitespace-nowrap px-space-md py-4">
                      <div className="font-label-md text-label-md font-extrabold">{inr(o.total)}</div>
                      <div className="inline-flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant">
                        <span className={`material-symbols-outlined text-[14px] ${o.paid ? "text-tertiary" : ""}`}>{o.paid ? "check_circle" : "schedule"}</span>
                        {o.payment}
                      </div>
                    </td>

                    {/* ===== Status dropdown (4 values) ===== */}
                    <td className="whitespace-nowrap px-space-md py-4 overflow-visible">
                      {cancelled ? (
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-label-sm text-label-sm font-bold ${STATUS_STYLES.cancelled.pill}`}>
                          <span className="h-1.5 w-1.5 rounded-full bg-outline" /> Cancelled
                        </span>
                      ) : (
                        <div className="flex flex-col items-start gap-1">
                          <StatusSelect
                            value={o.status}
                            onChange={(status) => changeOrderStatus(o.id, status)}
                          />
                          {o.status === "in-transit" && o.eta && (
                            <span className="pl-1 font-label-sm text-label-sm text-on-surface-variant">ETA {o.eta}</span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-space-md py-4">
                      <div className="flex min-w-[190px] flex-col items-start gap-2">
                        {rider ? (
                          <div className="flex items-center gap-2">
                            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-container font-label-sm text-label-sm font-bold">{initials(rider.name)}</div>
                            <div>
                              <div className="font-label-md text-label-md font-bold">{rider.name}</div>
                              <div className="flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant">
                                <span className="material-symbols-outlined text-[14px] text-tertiary"></span>{rider.vehicle} {rider.reg}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <span className="font-label-sm text-label-sm italic text-on-surface-variant">
                            {cancelled ? "—" : "Unassigned"}
                          </span>
                        )}
                        {!cancelled && o.status !== "delivered" && (
                          <div className="flex items-center gap-1.5">
                            <select
                              aria-label={`Select rider for order ${o.id}`}
                              value={selectedRiders[o.id] ?? o.riderId ?? ""}
                              onChange={(event) =>
                                setSelectedRiders((current) => ({ ...current, [o.id]: event.target.value }))
                              }
                              className="dispatch-rider-select"
                            >
                              <option value="">Select rider</option>
                              {riders.map((entry) => (
                                <option
                                  key={entry.id}
                                  value={entry.id}
                                  disabled={entry.status !== "available" && entry.id !== o.riderId}
                                >
                                  {entry.name} ({entry.id === o.riderId
                                    ? "Current"
                                    : entry.status === "available"
                                      ? "Available"
                                      : entry.status === "break"
                                        ? "On Break"
                                        : "In Transit"})
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={async () => {
                                const riderId = selectedRiders[o.id] ?? o.riderId;
                                setAssigningOrders((current) => ({ ...current, [o.id]: true }));
                                try {
                                  const assigned = await assignOrderToRider(o.id, riderId);
                                  if (assigned) {
                                    setSelectedRiders((current) => ({ ...current, [o.id]: riderId }));
                                  }
                                } finally {
                                  setAssigningOrders((current) => ({ ...current, [o.id]: false }));
                                }
                              }}
                              disabled={
                                assigningOrders[o.id] ||
                                !(selectedRiders[o.id] ?? o.riderId) ||
                                (selectedRiders[o.id] ?? o.riderId) === o.riderId
                              }
                              className="cursor-pointer rounded-lg bg-primary-container px-2 py-1.5 font-label-sm text-label-sm font-bold text-on-primary-container transition-colors hover:bg-[#ebbd35] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {assigningOrders[o.id] ? "Assigning..." : rider ? "Reassign" : "Assign"}
                            </button>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-space-md py-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {o.status === "in-transit" && rider && (
                          <button type="button" className={textBtn} onClick={() => notify(`Live GPS tracking for ${rider.name} (#${o.id}) - ETA ${o.eta}`, "near_me")}>Track</button>
                        )}
                        {o.status === "pending" && (
                          <button type="button" className={textBtn} onClick={() => notify(`Payment check ping sent for #${o.id}`, "payment")}>Verify</button>
                        )}
                        <button type="button" className={textBtn} onClick={() => setDetailOrder(o)}>Details</button>
                        {!cancelled && (
                          <button type="button" className={iconBtn} title="View Invoice" aria-label="View invoice" onClick={() => notify(`Opening e-invoice for #${o.id}...`, "print")}>
                            <span className="material-symbols-outlined text-[18px]">receipt_long</span>
                          </button>
                        )}
                        {(o.status === "pending" || o.status === "packing") && (
                          <button type="button" title="Cancel Order" aria-label="Cancel order" onClick={() => setShowCancelModal(true)} className="cursor-pointer rounded-lg bg-surface-container-low p-1.5 text-error transition-all hover:bg-error-container active:scale-90">
                            <span className="material-symbols-outlined text-[18px]">close</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {visible.length === 0 && (
            <div className="fade-empty pop-in flex flex-col items-center py-12 text-center">
              <span className="material-symbols-outlined mb-2 text-[40px] text-on-surface-variant">search_off</span>
              <p className="font-label-lg text-label-lg text-on-surface">No orders found</p>
              <p className="font-body-sm text-body-sm text-on-surface-variant">Filter ya search badal ke try karo.</p>
            </div>
          )}
        </div>
        <OrderDetailsModal
          open={!!detailOrder}
          order={detailOrder}
          rider={detailOrder ? riderOf(detailOrder) : null}
          onClose={() => setDetailOrder(null)}
        />

      </div>
    </div>
  );
}
