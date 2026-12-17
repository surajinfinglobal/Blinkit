import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import BottomNav from '../components/BottomNav.jsx';
import PulseSplash from '../components/PulseSplash.jsx';
import OrderProgress from '../components/OrderProgress.jsx';
import {getMyOrdersAPI,cancelOrderAPI} from "../services/orderplaceService.js"
import ServerErrorImage from '../components/ServerErrorImage.jsx'
import NoOrder from '../assets/Blinkit _No_ Orders.png'
import Basket from '../assets/basket.png'
import headerbg from '../assets/headerbg.webp';
import { addToCart, updateCartQuantity } from '../services/cartService';
import socket, { connectSocket } from '../socket.js';
import {SendRaisehelp} from '../services/helpService.js'

/* ================= CONFIG ================= */

const SUPPORT = {
  phone: '+911234567890',
  email: 'support@example.com',
  whatsapp: '911234567890',
};

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'ongoing', label: 'Ongoing' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
];

const SORTS = [
  { id: 'recent', label: 'Recent first' },
  { id: 'oldest', label: 'Oldest first' },
  { id: 'high', label: 'Amount: High to Low' },
  { id: 'low', label: 'Amount: Low to High' },
];

const STAGE_BADGES = ['Order Received', 'Packed', 'Out for Delivery', 'At your door'];

const HELP_ISSUES = [
  { id: 'missing', label: 'Item missing', icon: 'production_quantity_limits' },
  { id: 'wrong', label: 'Wrong item received', icon: 'swap_horiz' },
  { id: 'quality', label: 'Quality issue', icon: 'thumb_down' },
  { id: 'late', label: 'Late delivery', icon: 'schedule' },
  { id: 'payment', label: 'Payment / refund', icon: 'currency_rupee' },
];

const MIN = 60 * 1000;

const inr = (n) => Number(n || 0).toLocaleString('en-IN');
const subtotalOf = (o) =>
  Number.isFinite(o.subtotal)
    ? o.subtotal
    : o.items.reduce((sum, item) => sum + item.price * item.qty, 0);
const totalOf = (o) =>
  Math.max(
    0,
    Number.isFinite(o.total)
      ? o.total
      : subtotalOf(o) + (o.handlingFee || 0) + (o.deliveryFee || 0) - (o.discount || 0),
  );
const itemCountOf = (o) => o.items.reduce((s, i) => s + i.qty, 0);

const fmtDate = (ts) => {
  const d = new Date(ts);
  const t = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
  const today = new Date();
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return `Today, ${t}`;
  if (d.toDateString() === yest.toDateString()) return `Yesterday, ${t}`;
  return `${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${t}`;
};

const getProgress = (order) => {
  const statusMap = {
    // ongoing stages
    received: { stage: 0, fill: 0 },
    packing: { stage: 1, fill: 33 },
    packed: { stage: 1, fill: 33 },
    picked_up: { stage: 1, fill: 50 },
    out_for_delivery: { stage: 2, fill: 75 },
    delivered: { stage: 3, fill: 100 },
    cancelled: { stage: 0, fill: 0 },
  };

  const s = statusMap[order.rawStatus] || statusMap.received;
  return { stage: s.stage, fill: s.fill };
};

const fmtCountdown = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const downloadInvoice = (o) => {
  const lines = [
    `INVOICE  #${o.id}`,
    `Date: ${fmtDate(o.placedAt)}`,
    `Status: ${o.status}`,
    `Deliver to: ${o.address}`,
    '',
    ...o.items.map((i) => `${i.name} (${i.unit}) x${i.qty}  -  Rs ${i.price * i.qty}`),
    '',
    `Item total: Rs ${subtotalOf(o)}`,
    `Delivery fee: Rs ${o.deliveryFee}`,
    `Handling fee: Rs ${o.handlingFee}`,
    ...(o.discount ? [`Discount: -Rs ${o.discount}`] : []),
    `TOTAL: Rs ${totalOf(o)}`,
    `Paid via: ${o.payment}`,
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `invoice-${o.id}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

/* ================= SMALL UI PIECES ================= */

const OrderThumb = ({ src, name, size = 40 }) => {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const showFallback = !src || failed;
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#edf1ed] ${
        loaded || showFallback ? 'bg-[#f4f8ef]' : 'shimmer'
      }`}
      style={{ width: size, height: size }}
    >
      {showFallback ? (
        <span className="material-symbols-outlined text-[#755b00]" style={{ fontSize: size * 0.5 }}>
          nutrition
        </span>
      ) : (
        <img
          src={src}
          alt={name}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </div>
  );
};

/* Bottom sheet (portal => BottomNav ke upar) */
const Sheet = ({ title, onClose, children }) => {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/40 fade-in" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="sheet-up w-full max-w-lg max-h-[88dvh] overflow-y-auto no-scrollbar rounded-t-3xl bg-white p-5"
        style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#e8e8e6]" />
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[17px] font-bold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f5e61] transition hover:bg-[#eeeeec] active:scale-90"
          >
            <span className="material-symbols-outlined text-[22px]">close</span>
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
};

/* Repeat Order button: idle -> loading -> done */
const RepeatButton = ({ onRepeat, className = '' }) => {
  const [state, setState] = useState('idle');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const handle = async () => {
    if (state === 'loading') return;
    setState('loading');
    const ok = await onRepeat();
    if (ok) {
      setState('done');
      timer.current = setTimeout(() => setState('idle'), 1800);
    } else {
      setState('idle');
    }
  };

  return (
    <button
      type="button"
      onClick={handle}
      disabled={state === 'loading'}
      className={`flex h-10 w-full items-center justify-center gap-1 rounded-full px-2 text-[10px] font-bold shadow-sm transition-all active:scale-95 disabled:opacity-80 sm:text-[11px] ${className} ${
        state === 'done' ? 'added-pop bg-[#EAF5EC] text-[#0C831F]' : 'bg-[#F7D61D] text-[#1a1c1b]'
      }`}
    >
      {state === 'loading' ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-black/20 border-t-black" />
      ) : (
        <span className="material-symbols-outlined text-[17px]">{state === 'done' ? 'check' : 'replay'}</span>
      )}
      {state === 'done' ? 'Added' : 'Repeat Order'}
    </button>
  );
};

/* ================= ORDER CARDS ================= */

const OngoingCard = ({ order, now, index, onTrack, onRider, onCancel }) => {
  const { stage } = getProgress(order);
  const [itemsOpen, setItemsOpen] = useState(false);
  const remaining = Math.max(0, order.deliverAt - now);
  const mins = Math.ceil(remaining / MIN);
  const steps = [
    { label: 'Placed', icon: 'shopping_bag' },
    { label: 'Packed', icon: 'storefront' },
    { label: 'On the way', icon: 'two_wheeler' },
    { label: 'Delivered', icon: 'check' },
  ];
  const paymentLabel =
    order.payment === 'Online' && order.paymentStatus === 'paid'
      ? 'Paid Online'
      : order.payment;
  const deliveryMessage =
    stage === 2
      ? 'Your order is on the way!'
      : stage === 1
        ? 'We are preparing your order.'
        : stage === 3
          ? 'Your rider is at your door!'
          : 'Your order has been received.';

  return (
    <article
      className="fade-up relative flex w-full min-w-0 flex-col gap-3 overflow-hidden rounded-[26px] border border-[#e9edf4] bg-white p-3.5 shadow-[0_8px_28px_rgba(24,39,75,0.08)] sm:gap-4 sm:p-4"
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <header className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f3f5f9] text-[#121c2a]">
            <span className="material-symbols-outlined text-[22px] leading-none">receipt_long</span>
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-[14px] font-extrabold leading-5 text-[#121c2a] sm:text-[16px]">
              Order #{order.id}
            </h2>
            <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[10px] text-[#5f6680] sm:text-[12px]">
              <span className="material-symbols-outlined text-[14px] leading-none">calendar_month</span>
              <span className="truncate">{fmtDate(order.placedAt)}</span>
              <span className="mx-0.5 text-[#a2a8b5]">|</span>
              <span className="material-symbols-outlined text-[14px] leading-none">credit_card</span>
              <span className="truncate">{paymentLabel}</span>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#e6f8df] px-3 py-2 text-[#087c27]">
          <span className="material-symbols-outlined text-[17px] leading-none">check_circle</span>
          <span className="text-[11px] font-extrabold sm:text-[13px]">
            {stage === 0 ? 'Placed' : stage === 1 ? 'Packed' : stage === 2 ? 'On the way' : 'Delivered'}
          </span>
        </div>
      </header>

      <section className="relative flex min-h-[112px] items-center overflow-hidden rounded-[22px] bg-gradient-to-r from-[#e7f7e5] to-[#f2fae9] px-3  sm:min-h-[132px] sm:px-5">
        <div className="pointer-events-none absolute -right-2 bottom-0 h-20 w-20 rounded-full bg-[#d7efca]/60 blur-xl" />
        <img
          src={Basket}
          alt=""
          aria-hidden="true"
          className="relative z-10 h-[88px] w-[100px] shrink-0 object-contain sm:h-[108px] sm:w-[128px]"
        />
        <div className="relative z-10 min-w-0 pl-1 sm:pl-3">
          <h3 className="text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-[#101b31] sm:text-[30px]">
            {stage === 3 ? 'Rider is at your door' : `Arriving in ${mins} min${mins === 1 ? '' : 's'}`}
          </h3>
          <p className="mt-1 text-[12px] font-medium text-[#515c73] sm:text-[16px]">
            {deliveryMessage}
          </p>
        </div>
      </section>

      <section aria-label="Order progress" className="px-1 pb-1 pt-0.5">
        <div className="relative grid grid-cols-4">
          <div className="absolute left-[12.5%] right-[12.5%] top-[15px] h-1 rounded-full bg-[#e1e4eb]">
            <div
              className="h-full rounded-full bg-[#078b32] transition-[width] duration-700"
              style={{ width: `${(Math.min(stage, 3) / 3) * 100}%` }}
            />
          </div>
          {steps.map((step, stepIndex) => {
            const complete = stepIndex < stage;
            const current = stepIndex === stage;
            return (
              <div key={step.label} className="z-10 flex min-w-0 flex-col items-center text-center">
                <span
                  className={`relative flex h-[30px] w-[30px] items-center justify-center rounded-full ${
                    complete || current ? 'bg-[#078b32] text-white' : 'bg-[#e6e8ed] text-[#81899a]'
                  } ${current && stepIndex === 2 ? 'h-12 w-12 -mt-2.5' : ''}`}
                >
                  {current && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 animate-ping rounded-full bg-[#078b32]/40 motion-reduce:animate-none"
                    />
                  )}
                  <span className="material-symbols-outlined relative z-10 text-[17px] leading-none">
                    {complete ? 'check' : step.icon}
                  </span>
                </span>
                <span className={`mt-1.5 w-full truncate text-[10px] sm:text-[12px] ${
                  current ? 'font-bold text-[#078b32]' : complete ? 'font-semibold text-[#121c2a]' : 'text-[#5f6680]'
                }`}>
                  {step.label}
                </span>
                {stepIndex === 0 && (
                  <span className="text-[9px] text-[#5f6680] sm:text-[10px]">
                    {new Date(order.placedAt).toLocaleTimeString('en-IN', {
                      hour: 'numeric',
                      minute: '2-digit',
                      hour12: true,
                    })}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section aria-label="Order items" className="min-w-0 rounded-[22px] border border-[#e9edf4] bg-white p-3.5 sm:p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-[16px] font-extrabold text-[#101b31] sm:text-[18px]">
            <span className="material-symbols-outlined text-[23px] leading-none text-[#f4b400]">shopping_bag</span>
            Order Items
          </h3>
          <span className="shrink-0 rounded-full bg-[#e6f8ea] px-3 py-1.5 text-[11px] font-bold text-[#087c27] sm:text-[13px]">
            {itemCountOf(order)} {itemCountOf(order) === 1 ? 'Item' : 'Items'}
          </span>
        </div>
        {order.items.length > 1 && (
          <button
            type="button"
            onClick={() => setItemsOpen((isOpen) => !isOpen)}
            aria-expanded={itemsOpen}
            className="mb-1 flex w-full items-center justify-between rounded-xl bg-[#f8fafb] px-3 py-2 text-left text-[11px] font-semibold text-[#087c27] transition active:scale-[0.99]"
          >
            <span>{itemsOpen ? 'Show fewer products' : `View all ${order.items.length} products`}</span>
            <span className={`material-symbols-outlined text-[18px] leading-none transition-transform ${itemsOpen ? 'rotate-180' : ''}`}>
              expand_more
            </span>
          </button>
        )}
        <div className="divide-y divide-[#edf0f5]">
          {(itemsOpen || order.items.length === 1 ? order.items : order.items.slice(0, 1)).map((it) => (
            <div key={it.id} className="flex min-w-0 items-center gap-3 py-3 sm:gap-4">
              <div className="relative shrink-0">
                <OrderThumb src={it.image} name={it.name} size={54} />
                <span className="absolute -bottom-1 -left-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#138b36] px-1 text-[9px] font-extrabold text-white shadow-sm">
                  {it.qty}×
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-[12px] font-bold leading-4 text-[#101b31] sm:text-[14px]">
                  {it.name}
                </p>
                <p className="mt-1 truncate text-[11px] text-[#5f6680]">
                  {it.unit} <span className="px-1 text-[#a2a8b5]">·</span> Qty: {it.qty}
                </p>
              </div>
              <span className="shrink-0 whitespace-nowrap text-right text-[13px] font-extrabold tabular-nums text-[#101b31] sm:text-[16px]">
                ₹{inr(it.price * it.qty)}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section
        aria-label="Order summary"
        className="grid grid-cols-1 gap-2 rounded-[22px] bg-[#edf8ed] p-2.5 min-[400px]:grid-cols-2 sm:gap-3 sm:p-4"
      >
        <div className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-white/70 px-3 py-3 sm:gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#138b36] sm:h-10 sm:w-10">
            <span aria-hidden="true" className="material-symbols-outlined block leading-none text-white">
              format_list_bulleted
            </span>
          </span>
          <div className="min-w-0">
            <p className="text-[11px] text-[#4c5a68] sm:text-[13px]">Total Items</p>
            <p className="text-[15px] font-extrabold text-[#101b31] sm:text-[18px]">
              {itemCountOf(order)} {itemCountOf(order) === 1 ? 'Item' : 'Items'}
            </p>
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-white/70 px-3 py-3 sm:gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#138b36] sm:h-10 sm:w-10">
            <span aria-hidden="true" className="material-symbols-outlined block leading-none text-white">
              currency_rupee
            </span>
          </span>
          <div className="min-w-0">
            <p className="text-[11px] text-[#4c5a68] sm:text-[13px]">Total Amount</p>
            <p className="whitespace-nowrap text-[17px] font-extrabold leading-6 tabular-nums text-[#101b31] sm:text-[23px]">
              ₹{inr(totalOf(order))}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onRider}
          className="flex h-11 min-w-0 items-center justify-center gap-1 rounded-full border border-[#d9dce6] bg-[#f8f8fb] px-2 text-[11px] font-bold text-[#101b31] transition-all active:scale-95 sm:h-12 sm:gap-1.5 sm:text-[14px]"
        >
          <span className="material-symbols-outlined shrink-0 text-[18px] leading-none">call</span>
          <span className="truncate">Contact Rider</span>
        </button>
        <button
          type="button"
          onClick={onTrack}
          className="flex h-11 min-w-0 items-center justify-center gap-1 rounded-full bg-[#ffd51e] px-2 text-[11px] font-bold text-black shadow-sm transition-all active:scale-95 sm:h-12 sm:gap-1.5 sm:text-[14px]"
        >
          <span className="material-symbols-outlined shrink-0 text-[18px] leading-none">near_me</span>
          <span className="truncate">Track Live</span>
        </button>
      </div>

      {stage <= 1 && (
        <button
          type="button"
          onClick={onCancel}
          className="flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-[#ffebeb] text-[12px] font-bold text-[#e21d1d] transition-all active:scale-[0.99]"
        >
          <span className="material-symbols-outlined text-[18px] leading-none">cancel</span>
          Cancel Order
        </button>
      )}
    </article>
  );
};

const PastCard = ({ order, index, open, onToggle, onInvoice, onRate, onHelp, onRepeat }) => {
  const cancelled = order.status === 'cancelled';
  const first = order.items[0];
  const extra = order.items.length - 1;
  const summary =
    order.items.length === 1
      ? first.name
      : `${first.name}${order.items.length === 2 ? ` & ${order.items[1].name}` : ` & ${extra} more`}`;

  return (
    <article
      className="fade-up flex w-full min-w-0 flex-col gap-3 rounded-[26px] border border-[#e9edf4] bg-white p-3.5 shadow-[0_8px_28px_rgba(24,39,75,0.08)] sm:gap-4 sm:p-4"
      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
    >
      <header className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f3f5f9] text-[#121c2a]">
            <span className="material-symbols-outlined leading-none">receipt_long</span>
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-[14px] font-extrabold leading-5 text-[#121c2a] sm:text-[16px]">
              Order #{order.id}
            </h2>
            <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[10px] text-[#5f6680] sm:text-[12px]">
              <span className="material-symbols-outlined text-[14px] leading-none">calendar_month</span>
              <span className="truncate">{fmtDate(order.placedAt)}</span>
              <span className="mx-0.5 text-[#a2a8b5]">|</span>
              <span className="material-symbols-outlined text-[14px] leading-none">credit_card</span>
              <span className="truncate">{order.payment}</span>
            </div>
          </div>
        </div>
        <div
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-2 ${
            cancelled ? 'bg-[#ffebeb] text-[#c62828]' : 'bg-[#e6f8df] text-[#087c27]'
          }`}
        >
          <span className="material-symbols-outlined text-[16px] leading-none">
            {cancelled ? 'cancel' : 'check_circle'}
          </span>
          <span className="text-[10px] font-extrabold sm:text-[12px]">{cancelled ? 'Cancelled' : 'Delivered'}</span>
        </div>
      </header>

      <p className="text-[11px] font-medium text-[#5f6680] sm:text-[12px]">
        {cancelled ? `Refund of ₹${inr(totalOf(order))} processed` : `Delivered in ${order.deliveredInMins} mins`}
      </p>

      <section className="min-w-0 rounded-[22px] border border-[#e9edf4] bg-white p-3.5 sm:p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-[16px] font-extrabold text-[#101b31] sm:text-[18px]">
            <span className="material-symbols-outlined text-[23px] leading-none text-[#f4b400]">shopping_bag</span>
            Order Items
          </h3>
          <span className="shrink-0 rounded-full bg-[#e6f8ea] px-3 py-1.5 text-[11px] font-bold text-[#087c27] sm:text-[13px]">
            {itemCountOf(order)} {itemCountOf(order) === 1 ? 'Item' : 'Items'}
          </span>
        </div>
      {order.items.length > 1 ? (
        <>
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            className="flex w-full min-w-0 items-center gap-3 rounded-2xl bg-[#f8fafb] p-2.5 text-left transition active:scale-[0.99]"
          >
            <OrderThumb src={first.image} name={first.name} size={48} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-bold text-[#101b31] sm:text-[14px]">{summary}</p>
              <p className="mt-1 text-[11px] text-[#5f6680]">
                {first.unit} · Qty: {first.qty} <span className="px-1">·</span>
                {open ? 'Hide details' : `View all ${order.items.length} products`}
              </p>
            </div>
            <span
              className={`material-symbols-outlined shrink-0 text-[20px] leading-none text-[#5f6680] transition-transform duration-300 ${
                open ? 'rotate-180' : ''
              }`}
            >
              expand_more
            </span>
          </button>

          <div className={`grid transition-all duration-300 ease-out ${open ? 'mt-2 grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
            <div className="min-h-0 overflow-hidden">
              <div className="divide-y divide-[#edf0f5]">
                {order.items.map((it) => (
                  <div key={it.id} className="flex min-w-0 items-center gap-3 py-2.5 sm:gap-4">
                    <OrderThumb src={it.image} name={it.name} size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-[12px] font-bold leading-4 text-[#101b31] sm:text-[14px]">{it.name}</p>
                      <p className="mt-1 text-[11px] text-[#5f6680]">{it.unit} · Qty: {it.qty}</p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-right text-[13px] font-extrabold tabular-nums text-[#101b31] sm:text-[15px]">
                      ₹{inr(it.price * it.qty)}
                    </span>
                  </div>
                ))}
              </div>
              <p className="pt-2 text-[11px] text-[#5f6680]">Paid via {order.payment}</p>
            </div>
          </div>
        </>
      ) : (
        <div className="flex min-w-0 items-center gap-3 rounded-2xl bg-[#f8fafb] p-2.5">
          <OrderThumb src={first.image} name={first.name} size={48} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-bold text-[#101b31] sm:text-[14px]">{first.name}</p>
            <p className="mt-1 text-[11px] text-[#5f6680]">{first.unit} · Qty: {first.qty}</p>
          </div>
          <span className="shrink-0 whitespace-nowrap text-right text-[13px] font-extrabold tabular-nums text-[#101b31] sm:text-[15px]">
            ₹{inr(first.price * first.qty)}
          </span>
        </div>
      )}
      </section>

      <section
        aria-label="Order summary"
        className="grid grid-cols-1 gap-2 rounded-[22px] bg-[#edf8ed] p-2.5 min-[400px]:grid-cols-2 sm:gap-3 sm:p-4"
      >
        <div className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-white/70 px-3 py-3 sm:gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#138b36] sm:h-10 sm:w-10">
            <span aria-hidden="true" className="material-symbols-outlined block leading-none text-white">format_list_bulleted</span>
          </span>
          <div className="min-w-0">
            <p className="text-[11px] text-[#4c5a68] sm:text-[13px]">Total Items</p>
            <p className="text-[15px] font-extrabold text-[#101b31] sm:text-[18px]">
              {itemCountOf(order)} {itemCountOf(order) === 1 ? 'Item' : 'Items'}
            </p>
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-white/70 px-3 py-3 sm:gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#138b36] sm:h-10 sm:w-10">
            <span aria-hidden="true" className="material-symbols-outlined block leading-none text-white">
              currency_rupee
            </span>
          </span>
          <div className="min-w-0">
            <p className="text-[11px] text-[#4c5a68] sm:text-[13px]">Total Amount</p>
            <p className="whitespace-nowrap text-[17px] font-extrabold leading-6 tabular-nums text-[#101b31] sm:text-[23px]">
              ₹{inr(totalOf(order))}
            </p>
          </div>
        </div>
      </section>

      {order.helpRequest && (
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#755b00]">
          <span className="material-symbols-outlined leading-none">support_agent</span>
          Help requested: {HELP_ISSUES.find((h) => h.id === order.helpRequest.issue)?.label}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button
          type="button"
          onClick={onInvoice}
          className="flex h-10 items-center justify-center gap-1 rounded-full border border-[#d9dce6] bg-[#f8f8fb] px-2 text-[10px] font-bold text-[#101b31] transition active:scale-95 sm:text-[11px]"
        >
          <span className="material-symbols-outlined leading-none">receipt</span>
          {cancelled ? 'Receipt' : 'Invoice'}
        </button>
        {!cancelled && (
          <button
            type="button"
            onClick={onRate}
            className="flex h-10 items-center justify-center gap-1 rounded-full border border-[#d9dce6] bg-[#f8f8fb] px-2 text-[10px] font-bold text-[#101b31] transition active:scale-95 sm:text-[11px]"
          >
            <span
              className="material-symbols-outlined leading-none text-[#c79a00]"
              style={order.rating ? { fontVariationSettings: "'FILL' 1" } : undefined}
            >
              star
            </span>
            {order.rating ? `Rated ${order.rating.stars}` : 'Rate'}
          </button>
        )}
        <button
          type="button"
          onClick={onHelp}
          className="flex h-10 items-center justify-center gap-1 rounded-full border border-[#d9dce6] bg-[#f8f8fb] px-2 text-[10px] font-bold text-[#101b31] transition active:scale-95 sm:text-[11px]"
        >
          <span className="material-symbols-outlined leading-none">help_outline</span>
          Help
        </button>
        <RepeatButton
          onRepeat={onRepeat}
          className={cancelled ? 'col-span-2 sm:col-span-1' : ''}
        />
      </div>
    </article>
  );
};

/* ================= SHEETS ================= */

const RiderSheet = ({ order, onClose }) => (
  <Sheet title="Contact Rider" onClose={onClose}>
    <div className="mb-4 flex items-center gap-3 rounded-2xl bg-[#f4f4f2] p-3">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F7D61D]">
        <span className="material-symbols-outlined text-[26px]">two_wheeler</span>
      </div>
      <div>
        <p className="text-[15px] font-bold">{order.rider.name}</p>
        <p className="flex items-center gap-1 text-[12px] text-[#5f5e61]">
          <span className="material-symbols-outlined text-[14px] text-[#c79a00]" style={{ fontVariationSettings: "'FILL' 1" }}>
            star
          </span>
          {order.rider.rating} • Delivering order #{order.id}
        </p>
      </div>
    </div>
    <div className="grid grid-cols-3 gap-2">
      <a href={`tel:${order.rider.phone}`} className="flex flex-col items-center gap-1 rounded-2xl bg-[#F7D61D] py-3 text-[12px] font-bold active:scale-95 transition">
        <span className="material-symbols-outlined">call</span>Call
      </a>
      <a href={`sms:${order.rider.phone}`} className="flex flex-col items-center gap-1 rounded-2xl bg-[#e8e8e6] py-3 text-[12px] font-bold active:scale-95 transition">
        <span className="material-symbols-outlined">sms</span>Message
      </a>
      <a
        href={`https://wa.me/${SUPPORT.whatsapp}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex flex-col items-center gap-1 rounded-2xl bg-[#e8e8e6] py-3 text-[12px] font-bold active:scale-95 transition"
      >
        <span className="material-symbols-outlined">chat</span>WhatsApp
      </a>
    </div>
    <p className="mt-3 text-[11px] text-[#5f5e61]">Please contact the rider only about your delivery.</p>
  </Sheet>
);

const TrackSheet = ({ order, now, onClose, onRider }) => {
  const ongoing = order.status === 'ongoing';
  const { stage } = ongoing ? getProgress(order) : { stage: 3 };
const p = ongoing ? getProgress(order).fill / 100 : 1;
  const remaining = ongoing ? Math.max(0, order.deliverAt - now) : 0;
  const pathRef = useRef(null);
  const [geo, setGeo] = useState({ len: 0, x: 30, y: 140 });

  useLayoutEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const len = path.getTotalLength();
    const pt = path.getPointAtLength(len * p);
    setGeo({ len, x: pt.x, y: pt.y });
  }, [p]);

  return (
    <Sheet title="Live Tracking" onClose={onClose}>
      {/* Map-style route */}
      <div className="overflow-hidden rounded-2xl bg-[#eef3e6]">
        <svg viewBox="0 0 320 170" className="block w-full">
          <defs>
            <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M20 0H0V20" fill="none" stroke="#dfe7d2" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="320" height="170" fill="url(#grid)" />
          <path
            ref={pathRef}
            d="M30 140 C 90 140, 80 40, 150 70 S 250 130, 290 30"
            fill="none"
            stroke="#c9d3ba"
            strokeWidth="5"
            strokeLinecap="round"
            className="route-dash"
          />
          <path
            d="M30 140 C 90 140, 80 40, 150 70 S 250 130, 290 30"
            fill="none"
            stroke="#F7D61D"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={geo.len || 1}
            strokeDashoffset={(geo.len || 1) * (1 - p)}
            style={{ transition: 'stroke-dashoffset 1s linear' }}
          />
          {/* Store */}
          <g transform="translate(30 140)">
            <circle r="10" fill="#fff" stroke="#755b00" strokeWidth="2" />
            <circle r="4" fill="#755b00" />
          </g>
          {/* Home */}
          <g transform="translate(290 30)">
            <circle r="16" fill="#F7D61D" className="home-pulse" />
            <circle r="10" fill="#1a1c1b" />
            <path d="M-5 1 L0 -4 L5 1 V5 H-5Z" fill="#F7D61D" />
          </g>
          {/* Rider */}
          <g style={{ transform: `translate(${geo.x}px, ${geo.y}px)`, transition: 'transform 1s linear' }}>
            <circle r="14" fill="#F7D61D" opacity="0.35" className="rider-pulse" />
            <circle r="9" fill="#F7D61D" stroke="#fff" strokeWidth="2.5" />
            <circle r="3" fill="#1a1c1b" />
          </g>
        </svg>
      </div>

      {/* Status */}
      <div className="mt-4 flex items-center justify-between">
        <div>
          <p className="text-[18px] font-bold leading-6">
            {!ongoing ? 'Order delivered' : stage === 3 ? 'Rider is at your door' : `Arriving in ${Math.ceil(remaining / MIN)} min`}
          </p>
          <p className="text-[12px] text-[#5f5e61]">{ongoing ? STAGE_BADGES[stage] : 'Hope you enjoyed it!'}</p>
        </div>
        {ongoing && (
          <span className="rounded-xl bg-[#1a1c1b] px-3 py-1.5 font-mono text-[15px] font-bold tabular-nums text-[#F7D61D]">
            {fmtCountdown(remaining)}
          </span>
        )}
      </div>

      {ongoing && (
        <div className="mt-3">
          <OrderProgress status={order.rawStatus} />
        </div>
      )}

      {/* Rider + PIN */}
      <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#f4f4f2] p-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F7D61D]">
          <span className="material-symbols-outlined">two_wheeler</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold">{order.rider.name}</p>
          <p className="text-[11px] text-[#5f5e61]">★ {order.rider.rating} • Your delivery partner</p>
        </div>
        <button
          type="button"
          onClick={onRider}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F7D61D] active:scale-90 transition"
          aria-label="Contact rider"
        >
          <span className="material-symbols-outlined text-[20px]">call</span>
        </button>
      </div>

      {ongoing && (
        <div className="mt-3 flex items-center justify-between rounded-2xl border border-dashed border-[#F7D61D] bg-[#F7D61D]/10 px-4 py-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#755b00]">Delivery PIN</p>
            <p className="text-[11px] text-[#5f5e61]">Rider ko delivery par batao</p>
          </div>
          <span className="font-mono text-[22px] font-extrabold tracking-[0.3em]">{order.otp}</span>
        </div>
      )}

      <p className="mt-3 flex items-start gap-1.5 text-[11px] text-[#5f5e61]">
        <span className="material-symbols-outlined text-[15px]">location_on</span>
        {order.address}
      </p>
    </Sheet>
  );
};

const InvoiceSheet = ({ order, onClose, onToast }) => {
  const navigate = useNavigate();
  return (
    <Sheet title={order.status === 'cancelled' ? 'Receipt' : 'Invoice'} onClose={onClose}>
    <div className="mb-3 flex items-center justify-between text-[12px] text-[#5f5e61]">
      <span>#{order.id}</span>
      <span>{fmtDate(order.placedAt)}</span>
    </div>
    <div className="divide-y divide-[#f0f0ee] rounded-2xl bg-[#F5F7FA] px-3">
      {order.items.map((it) => (
        <div key={it.id} className="flex items-center justify-between py-2.5 text-[13px]">
          <span className="min-w-0 flex-1 truncate pr-2">
            {it.name} <span className="text-[#5f5e61]">({it.unit}) × {it.qty}</span>
          </span>
          <span className="font-semibold">₹{inr(it.price * it.qty)}</span>
        </div>
      ))}
    </div>
    <div className="mt-3 flex flex-col gap-1.5 text-[13px]">
      <div className="flex justify-between"><span className="text-[#5f5e61]">Item total</span><span>₹{inr(subtotalOf(order))}</span></div>
      <div className="flex justify-between"><span className="text-[#5f5e61]">Delivery fee</span><span>{order.deliveryFee ? `₹${order.deliveryFee}` : 'FREE'}</span></div>
      <div className="flex justify-between"><span className="text-[#5f5e61]">Handling fee</span><span>₹{order.handlingFee}</span></div>
      {order.discount > 0 && (
        <div className="flex justify-between text-[#0C831F]"><span>Discount</span><span>- ₹{order.discount}</span></div>
      )}
      <div className="mt-1 flex justify-between border-t border-[#e8e8e6] pt-2 text-[16px] font-bold">
        <span>Total</span><span>₹{inr(totalOf(order))}</span>
      </div>
      <p className="text-[11px] text-[#5f5e61]">Paid via {order.payment}</p>
    </div>
    <button
      type="button"
      onClick={() => {
        navigate('/Receipt', { state: { order } });
      }}
      className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#F7D61D] text-[14px] font-bold shadow-sm transition active:scale-[0.98]"
    >
      <span className="material-symbols-outlined text-[20px]">download</span>
      Download {order.status === 'cancelled' ? 'receipt' : 'invoice'}
    </button>
  </Sheet>
  );
};

const RateSheet = ({ order, onSave, onClose }) => {
  const [stars, setStars] = useState(order.rating?.stars || 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(order.rating?.comment || '');
  const [done, setDone] = useState(false);
  const labels = ['', 'Poor', 'Okay', 'Good', 'Great', 'Loved it!'];
  const shown = hover || stars;

  const submit = () => {
    onSave({ stars, comment: comment.trim() });
    setDone(true);
    setTimeout(onClose, 1200);
  };

  return (
    <Sheet title="Rate your order" onClose={onClose}>
      {done ? (
        <div className="flex flex-col items-center py-6 text-center">
          <svg className="h-20 w-20" viewBox="0 0 80 80">
            <circle cx="40" cy="40" r="36" fill="#EAF5EC" />
            <path className="check-draw" d="M25 41 L36 52 L56 30" fill="none" stroke="#259535" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p className="mt-3 text-[16px] font-bold">Thanks for rating!</p>
        </div>
      ) : (
        <>
          <p className="text-center text-[13px] text-[#5f5e61]">How was order #{order.id}?</p>
          <div className="mt-3 flex justify-center gap-2" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-label={`${n} star`} onMouseEnter={() => setHover(n)} onClick={() => setStars(n)} className="p-1 active:scale-90 transition-transform">
                <svg
                  key={n <= shown ? `on-${n}-${stars}` : `off-${n}`}
                  viewBox="0 0 24 24"
                  className={`h-10 w-10 transition-colors duration-200 ${n <= shown ? 'star-pop fill-[#F7D61D]' : 'fill-[#e8e8e6]'}`}
                >
                  <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                </svg>
              </button>
            ))}
          </div>
          <p className="mt-1 h-5 text-center text-[13px] font-semibold text-[#755b00]">{labels[shown]}</p>
          <textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Kuch aur batana chahte ho? (optional)"
            className="mt-3 w-full resize-none rounded-xl border border-[#e8e8e6] px-3.5 py-2.5 text-[13px] outline-none transition focus:border-[#F7D61D] focus:ring-1 focus:ring-[#F7D61D]"
          />
          <button
            type="button"
            onClick={submit}
            disabled={!stars}
            className="mt-4 h-12 w-full rounded-full bg-[#F7D61D] text-[14px] font-bold shadow-sm transition active:scale-[0.98] disabled:opacity-40"
          >
            {order.rating ? 'Update rating' : 'Submit'}
          </button>
        </>
      )}
    </Sheet>
  );
};

const HelpSheet = ({ order, onSubmit, onClose }) => {
  const [issue, setIssue] = useState(order?.helpRequest?.issue || null);
  return (
    <Sheet title="Help & Support" onClose={onClose}>
      {order && (
        <>
          <p className="mb-2 text-[12px] text-[#5f5e61]">Order #{order.id} mein kya problem hui?</p>
          <div className="flex flex-col gap-2">
            {HELP_ISSUES.map((h) => {
              const active = issue === h.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setIssue(h.id)}
                  className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition active:scale-[0.99] ${
                    active ? 'border-[#F7D61D] bg-[#F7D61D]/15' : 'border-[#eeeeec] bg-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px] text-[#755b00]">{h.icon}</span>
                  <span className="flex-1 text-[13px] font-semibold">{h.label}</span>
                  {active && <span className="material-symbols-outlined check-pop text-[18px] text-[#259535]">check_circle</span>}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={!issue}
            onClick={() => onSubmit(issue)}
            className="mt-4 h-12 w-full rounded-full bg-[#F7D61D] text-[14px] font-bold shadow-sm transition active:scale-[0.98] disabled:opacity-40"
          >
            Raise request
          </button>
          <div className="my-4 h-px bg-[#eeeeec]" />
        </>
      )}
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#5f5e61]">Talk to us</p>
      <div className="grid grid-cols-3 gap-2">
        <a href={`tel:${SUPPORT.phone}`} className="rounded-xl bg-[#f4f4f2] py-3 text-center text-[12px] font-semibold active:scale-95 transition">Call</a>
        <a href={`mailto:${SUPPORT.email}`} className="rounded-xl bg-[#f4f4f2] py-3 text-center text-[12px] font-semibold active:scale-95 transition">Email</a>
        <a href={`https://wa.me/${SUPPORT.whatsapp}`} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-[#f4f4f2] py-3 text-center text-[12px] font-semibold active:scale-95 transition">WhatsApp</a>
      </div>
    </Sheet>
  );
};

const HandleRaisehelp = async (orderId, issue) => {
    const helpayload = {
        orderId: orderId,
        issue: issue,
    };
    try{
      await SendRaisehelp(helpayload);
    }catch(err){
      console.error('Error raising help request:', err);
      throw err; // Rethrow the error to be handled by the caller
    }


};

const ConfirmCancel = ({ order, onConfirm, onClose ,loading}) =>
  createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 px-4 backdrop-blur-sm fade-in"
      onClick={loading ? undefined : onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-order-title"
        aria-describedby="cancel-order-description"
        className="zoom-in flex w-full max-w-[320px] flex-col items-center rounded-2xl bg-white p-5 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500">
          <span className="material-symbols-outlined text-[28px]">delete_outline</span>
        </div>
        <h3 id="cancel-order-title" className="text-[18px] font-bold text-gray-900">Cancel Order?</h3>
        <p id="cancel-order-description" className="mb-5 mt-1 text-[13px] text-gray-500">
          Order #{order.id} will be cancelled, and a refund of ₹{inr(totalOf(order))} will be processed.
        </p>
        <div className="flex w-full gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="flex-1 rounded-xl bg-gray-100 py-2.5 text-[14px] font-semibold text-gray-700 transition-transform active:scale-95 disabled:opacity-60"
          >
            Keep order
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 rounded-xl bg-red-500 py-2.5 text-[14px] font-semibold text-white transition-transform active:scale-95 disabled:opacity-60"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                Cancelling...
              </span>
            ) : (
              "Yes, cancel"
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );

/* ================= PAGE ================= */

export default function MyOrders() {
  const navigate = useNavigate();

  // Fonts & Icons load karna
  useEffect(() => {
    const links = [
      'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap',
    ];
    const added = links.map((href) => {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      document.head.appendChild(l);
      return l;
    });
    return () => added.forEach((l) => l.remove());
  }, []);

  // ---- State ----
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState([]);
  const [ordersError, setOrdersError] = useState('');
  const [reloadOrders, setReloadOrders] = useState(0);
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [sortOpen, setSortOpen] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [sheet, setSheet] = useState(null); // { type, id }
  const [now, setNow] = useState(Date.now());
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const searchRef = useRef(null);
  const mainRef = useRef(null);
  const [cancelling, setCancelling] = useState(false);

  // BottomNav ki height naap lo (fixed ho ya in-flow, jagah reserve rahe)
  const navWrapRef = useRef(null);
  const [navH, setNavH] = useState(0);
  useLayoutEffect(() => {
    const el = navWrapRef.current?.firstElementChild;
    if (!el) return;
    const measure = () => setNavH(Math.round(el.getBoundingClientRect().height));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  });

  const handleBack = () => navigate(-1);

  const showToast = (message, { type = 'success', action = null } = {}) => {
    clearTimeout(toastTimer.current);
    setToast({ message, type, action, key: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), action ? 3800 : 2200);
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  useEffect(() => {
    let active = true;
     const fetchOrders = () => {
      //  console.log(`[MyOrders] Fetching orders at ${new Date().toLocaleTimeString()}`);
     getMyOrdersAPI()
      .then((apiOrders) => {
        if (!active) return;
        //  console.log(`[MyOrders] Orders fetched:`, apiOrders.length);
        const mappedOrders = apiOrders.map((order) => {
          const parsedPlacedAt = new Date(order.createdAt).getTime();
          const placedAt = Number.isFinite(parsedPlacedAt) ? parsedPlacedAt : Date.now();
          const bill = order.billDetails || {};
          const rider = order.assignedRider;

          const status = {
            received: 'ongoing',
            packing: 'ongoing',
            out_for_delivery: 'ongoing',
            delivered: 'delivered',
            cancelled: 'cancelled',
          }[order.orderStatus] || 'ongoing';

          return {
            id: order.orderId || order._id,
            placedAt,
            deliverAt: placedAt + 30 * MIN,
            status,
            rawStatus: order.orderStatus,
            
            items: (order.items || []).map((item) => ({
              id: item.productId,
              name: item.name,
              unit: item.unit,
              price: item.price,
              image: item.image || null,
              qty: item.quantity,
            })),
            discount: bill.discount || 0,
            payment: order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Online',
            paymentStatus: order.paymentStatus,
            address: [order.deliveryAddress?.label, order.deliveryAddress?.line]
              .filter(Boolean)
              .join(' · '),
            handlingFee: bill.handlingFee || 0,
            deliveryFee: bill.deliveryFee || 0,
            subtotal: bill.itemTotal,
            total: bill.grandTotal,
            deliveredInMins:
              status === 'delivered'
                ? Math.max(1, Math.round((Date.now() - placedAt) / MIN))
                : null,
            helpRequest: null,
            rider: {
              name: rider?.name || 'Not assigned',
              rating: '—',
              phone: rider?.phone || '',
            },
            otp: '----',
            rating: null,
            
          };
        });
        setOrders(mappedOrders);
        // console.log(mappedOrders);
        setOrdersError('');
      })
      .catch((error) => {
        console.error('Failed to load your orders', error);
        if (active) setOrdersError(error.message || 'Could not load orders. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  };
  fetchOrders(); // Pehla call
    const intervalId = setInterval(fetchOrders, 60000); // Har 60 seconds

    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, []);

  // Live tick (sirf tab jab koi ongoing order ho)
  const hasOngoing = orders.some((o) => o.status === 'ongoing');
  useEffect(() => {
    if (!hasOngoing) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [hasOngoing]);

  useEffect(() => {
    if (!hasOngoing) return;
    const id = setInterval(() => setReloadOrders((attempt) => attempt + 1), 60000);
    return () => clearInterval(id);
  }, [hasOngoing]);

  useEffect(() => {
    connectSocket();
    const onStatusUpdate = ({ order }) => {
      if (!order) return;
      const orderId = order.orderId || order._id;
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId && o.id !== order._id) return o;
          const rawStatus = order.orderStatus || o.rawStatus;
          const status = {
            received: 'ongoing',
            packing: 'ongoing',
            out_for_delivery: 'ongoing',
            delivered: 'delivered',
            cancelled: 'cancelled',
          }[rawStatus] || o.status;
          const rider = order.assignedRider;
          return {
            ...o,
            rawStatus,
            status,
            paymentStatus: order.paymentStatus ?? o.paymentStatus,
            deliveredInMins:
              status === 'delivered' && o.status !== 'delivered'
                ? Math.max(1, Math.round((Date.now() - o.placedAt) / MIN))
                : o.deliveredInMins,
            rider: rider
              ? {
                  name: rider.name || o.rider?.name || 'Not assigned',
                  rating: o.rider?.rating || '—',
                  phone: rider.phone || o.rider?.phone || '',
                }
              : o.rider,
          };
        })
      );
      showToast(`Order #${orderId} status updated`);
    };

    socket.on('order_status_updated', onStatusUpdate);
    return () => {
      socket.off('order_status_updated', onStatusUpdate);
    };
  }, []);

  const updateOrder = (id, patch) =>
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...(typeof patch === 'function' ? patch(o) : patch) } : o)));

  const sheetOrder = sheet ? orders.find((o) => o.id === sheet.id) : null;
  const closeSheet = () => setSheet(null);

  // ---- Derived lists ----
  const counts = useMemo(
    () => ({
      all: orders.length,
      ongoing: orders.filter((o) => o.status === 'ongoing').length,
      delivered: orders.filter((o) => o.status === 'delivered').length,
      cancelled: orders.filter((o) => o.status === 'cancelled').length,
    }),
    [orders]
  );

  const q = searchQuery.trim().toLowerCase();
  const searched = orders.filter(
    (o) => !q || o.id.toLowerCase().includes(q) || o.items.some((i) => i.name.toLowerCase().includes(q))
  );

  const ongoingList = searched.filter((o) => o.status === 'ongoing' && (activeFilter === 'all' || activeFilter === 'ongoing'));
  const pastList = useMemo(() => {
    const list = searched.filter((o) => o.status !== 'ongoing' && (activeFilter === 'all' || activeFilter === o.status));
    const sorters = {
      recent: (a, b) => b.placedAt - a.placedAt,
      oldest: (a, b) => a.placedAt - b.placedAt,
      high: (a, b) => totalOf(b) - totalOf(a),
      low: (a, b) => totalOf(a) - totalOf(b),
    };
    return [...list].sort(sorters[sortBy]);
  }, [searched, activeFilter, sortBy]);

  const isOrdersEmpty = ongoingList.length + pastList.length === 0;

  // ---- Actions ----
  const repeatOrder = async (o) => {
    try {
      for (const it of o.items) {
        await addToCart({ id: it.id, name: it.name, unit: it.unit, price: it.price, image: it.image });
        if (it.qty > 1) await updateCartQuantity(it.id, it.qty);
      }
      showToast(`${o.items.length} items added to cart`, {
        action: { label: 'View cart', onClick: () => navigate('/cart') },
      });
      return true;
    } catch (error) {
      // console.error('Repeat order error:', error);
      showToast(error.message || 'Could not add items to your cart. Please try again.', { type: 'error' });
      return false;
    }
  };

  const cancelOrder = async(o) => {
    if (cancelling) return;
    try{
      setCancelling(true);
      const response = await cancelOrderAPI(o.id);

      updateOrder(o.id, { 
      status: 'cancelled',
      rawStatus: 'cancelled',
      refundStatus: response.refund?.status || null,
    });
    setSheet(null);
    const refundMsg = response.refund 
      ? `Refund of ₹${inr(response.refund.amount)} is being processed.`
      : 'Order cancelled successfully.';
     showToast(refundMsg, {
      action: { 
        label: 'View details', 
        onClick: () => setSheet({ type: 'invoice', id: o.id }) 
      },
    });
 } catch (error) {
    // console.error('Cancel error:', error);
    showToast(error.message || 'Could not cancel the order. Please try again.', { type: 'error' });
  } finally {
    setCancelling(false);
  }
};


  
  const focusSearch = () => {
    mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => searchRef.current?.focus(), 250);
  };

  const listKey = `${activeFilter}-${sortBy}`;

  return (
    <>
      <style>{`
        html, body { width: 100%; margin: 0; padding: 0; min-height: 100%; }
        body { overscroll-behavior: none; -webkit-tap-highlight-color: transparent; }
        .pb-safe { padding-bottom: env(safe-area-inset-bottom, 0px); }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

        @keyframes headerIn { from { opacity: 0; transform: translateY(-100%); } to { opacity: 1; transform: translateY(0); } }
        .header-in { animation: headerIn 0.45s cubic-bezier(.2,.8,.2,1) backwards; }

        /* backwards fill => animation ke baad hover/active transforms kaam karte rahe */
        @keyframes fadeUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        .fade-up { animation: fadeUp 0.45s ease-out backwards; }

        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .fade-in { animation: fadeIn 0.2s ease-out; }
        @keyframes sheetUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
        .sheet-up { animation: sheetUp 0.3s cubic-bezier(.2,.8,.3,1); }
        @keyframes zoomIn { from { opacity: 0; transform: scale(0.92); } to { opacity: 1; transform: scale(1); } }
        .zoom-in { animation: zoomIn 0.2s ease-out; }
        @keyframes toastIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        .toast-in { animation: toastIn 0.25s ease-out; }
        @keyframes popDown { from { opacity: 0; transform: translateY(-6px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
        .pop-down { animation: popDown 0.18s ease-out; transform-origin: top right; }

        @keyframes shimmer { 0% { background-position: 100% 0; } 100% { background-position: -100% 0; } }
        .shimmer { background: linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 37%, #f3f4f6 63%); background-size: 400% 100%; animation: shimmer 1.4s ease infinite; }

        @keyframes barShine { from { transform: translateX(-100%); } to { transform: translateX(250%); } }
        .bar-shine { overflow: hidden; }
        .bar-shine::after { content: ""; position: absolute; inset: 0; width: 40%; background: linear-gradient(90deg, transparent, rgba(255,255,255,.6), transparent); animation: barShine 2s ease-in-out infinite; }

        @keyframes checkPop { 0% { transform: scale(0) rotate(-30deg); } 70% { transform: scale(1.25) rotate(5deg); } 100% { transform: scale(1) rotate(0); } }
        .check-pop { animation: checkPop 0.4s ease-out; }
        @keyframes drawCheck { from { stroke-dashoffset: 40; } to { stroke-dashoffset: 0; } }
        .check-draw { stroke-dasharray: 40; animation: drawCheck 0.5s ease-out 0.1s both; }
        @keyframes starPop { 0% { transform: scale(0.7); } 60% { transform: scale(1.25); } 100% { transform: scale(1); } }
        .star-pop { animation: starPop 0.3s ease-out; }
        @keyframes addedPop { 0% { transform: scale(0.85); } 60% { transform: scale(1.08); } 100% { transform: scale(1); } }
        .added-pop { animation: addedPop 0.3s ease-out; }
        @keyframes floaty { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
        .floaty { animation: floaty 2.6s ease-in-out infinite; }

        @keyframes dash { to { stroke-dashoffset: -24; } }
        .route-dash { stroke-dasharray: 6 6; animation: dash 1.2s linear infinite; }
        @keyframes ring { 0% { transform: scale(0.8); opacity: 0.7; } 100% { transform: scale(1.8); opacity: 0; } }
        .home-pulse, .rider-pulse { transform-box: fill-box; transform-origin: center; animation: ring 1.8s ease-out infinite; }

        @media (prefers-reduced-motion: reduce) {
          .header-in, .fade-up, .fade-in, .sheet-up, .zoom-in, .toast-in, .pop-down, .shimmer, .bar-shine::after,
          .check-pop, .check-draw, .star-pop, .added-pop, .floaty, .route-dash, .home-pulse, .rider-pulse { animation: none !important; }
        }
      `}</style>

     
      <div className="flex min-h-screen items-start justify-center bg-gray-100 text-[#1a1c1b] antialiased">
        <div className="relative flex h-[100dvh] max-h-screen w-full max-w-[auto] flex-col overflow-hidden bg-[#F5F7FA] shadow-2xl sm:h-[932px]">

          {/* ================= HEADER ================= */}
          <header className="header-in relative z-30 shrink-0 rounded-b-3xl   shadow-[0_1px_8px_rgba(0,0,0,0.04)] backdrop-blur-xl"style={{ backgroundImage: `url(${headerbg})` }}>
            <div className="flex h-16 items-center justify-between gap-2 px-4">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <button
                  onClick={handleBack}
                  aria-label="Go back"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all hover:bg-[#eeeeec] active:scale-90"
                  type="button"
                >
                  <span className="material-symbols-outlined text-[24px]">arrow_back</span>
                </button>
                <h1 className="truncate text-[20px] font-bold leading-[26px] tracking-[-0.015em]">My Orders</h1>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  aria-label="Search orders"
                  onClick={focusSearch}
                  className="flex h-10 w-10 items-center justify-center rounded-full transition-all hover:bg-[#eeeeec] active:scale-90"
                  type="button"
                >
                </button>

              </div>
            </div>
          </header>

          {/* ================= MAIN CONTENT ================= */}
          <main ref={mainRef} className="relative min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden overscroll-contain no-scrollbar bg-[#F5F7FA] pb-4 pt-2">
            <div className="flex w-full flex-col gap-4 px-4 pb-6">

              {/* Search & Filters */}
              <section className="flex flex-col gap-2 pt-1 fade-up">
                <div className="relative flex w-full items-center">
                  <div className="pointer-events-none absolute left-3 flex items-center text-[#7f7662]">
                    <span className="material-symbols-outlined text-[20px]">search</span>
                  </div>
                  <input
                    ref={searchRef}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-11 w-full rounded-full border border-transparent bg-white pl-10 pr-10 text-[14px] shadow-sm transition-all placeholder:text-[#7f7662] focus:border-[#F7D61D] focus:outline-none"
                    placeholder="Search orders or items..."
                    type="text"
                    aria-label="Search orders"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-full text-[#7f7662] transition hover:bg-[#eeeeec] active:scale-90"
                    >
                      <span className="material-symbols-outlined text-[18px]">close</span>
                    </button>
                  )}
                </div>

                <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 py-1">
                  {FILTERS.map((f) => {
                    const isActive = activeFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        onClick={() => setActiveFilter(f.id)}
                        onClickCapture={(e) => e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })}
                        className={`flex h-9 items-center justify-center whitespace-nowrap rounded-full px-3 text-[13px] font-semibold leading-[18px] tracking-[0.01em] shadow-sm transition-all duration-200 active:scale-95 ${
                          isActive ? 'scale-105 bg-[#F7D61D] text-[#1a1c1b]' : 'bg-white text-[#5f5e61]'
                        }`}
                      >
                        {f.label} ({counts[f.id]})
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* ================= EMPTY STATE ================= */}
              {loading ? (
                <PulseSplash/>
              ) : ordersError ? (
                <div role="alert" className="fade-up mt-4 flex flex-col items-center px-4 py-12 text-center">
                  <div className="fade-up -mt-2 flex flex-col items-center justify-start rounded-2xl bg-[#F5F7FA] px-2 pb-24 pt-0 text-center" onClick={() => navigate('/home')}>
                  <ServerErrorImage
                    onClick={() => {
                      setLoading(true);
                      setReloadOrders((attempt) => attempt + 1);
                    }}
                    alt="Server Error"
                    className="h-auto w-full max-w-[420px] mix-blend-multiply"
                  />
                </div>
                </div>
              ) : isOrdersEmpty ? (
                <div className="fade-up -mt-2 flex flex-col items-center justify-start rounded-2xl bg-[#F5F7FA] px-2 pb-24 pt-0 text-center" onClick={() => navigate('/home')}>
                  <img
                    src={NoOrder}
                    alt="No orders yet. Start shopping to place your first order."
                    className="h-auto w-full max-w-[420px] mix-blend-multiply"
                  />
                </div>
              ) : (
                <div key={listKey} className="flex flex-col gap-4">
                  {/* ================= ONGOING ================= */}
                  {ongoingList.length > 0 && (
                    <section className="flex w-full flex-col gap-3">
                      {ongoingList.map((o, i) => (
                        <OngoingCard
                          key={o.id}
                          order={o}
                          now={now}
                          index={i}
                          onTrack={() => navigate('/Confirmorder', { state: { trackedOrder: o } })}
                          onRider={() => setSheet({ type: 'rider', id: o.id })}
                          onCancel={() => setSheet({ type: 'cancel', id: o.id })}
                        />
                      ))}
                    </section>
                  )}

                  {/* ================= PAST ORDERS ================= */}
                  {pastList.length > 0 && (
                    <section className="flex w-full flex-col gap-3">
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-[17px] font-bold">Past Orders</h3>
                          <span key={pastList.length} className="added-pop rounded-full bg-[#e8e8e6] px-2 py-0.5 text-[11px] font-bold text-[#5f5e61]">
                            {pastList.length}
                          </span>
                        </div>

                        {/* Sort dropdown */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setSortOpen((v) => !v)}
                            aria-haspopup="listbox"
                            aria-expanded={sortOpen}
                            className="flex items-center gap-0.5 text-[13px] font-semibold active:opacity-60"
                          >
                            <span>{SORTS.find((s) => s.id === sortBy).label}</span>
                            <span className={`material-symbols-outlined text-[16px] transition-transform duration-200 ${sortOpen ? 'rotate-180' : ''}`}>
                              expand_more
                            </span>
                          </button>
                          {sortOpen && (
                            <>
                              <div className="fixed inset-0 z-40" onClick={() => setSortOpen(false)} />
                              <div role="listbox" className="pop-down absolute right-0 top-full z-50 mt-1 w-48 overflow-hidden rounded-2xl bg-white py-1 shadow-xl ring-1 ring-black/5">
                                {SORTS.map((s) => (
                                  <button
                                    key={s.id}
                                    role="option"
                                    aria-selected={sortBy === s.id}
                                    type="button"
                                    onClick={() => {
                                      setSortBy(s.id);
                                      setSortOpen(false);
                                    }}
                                    className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-[13px] transition hover:bg-[#f4f4f2] ${
                                      sortBy === s.id ? 'font-bold' : 'font-medium'
                                    }`}
                                  >
                                    {s.label}
                                    {sortBy === s.id && <span className="material-symbols-outlined text-[16px] text-[#755b00]">check</span>}
                                  </button>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      {pastList.map((o, i) => (
                        <PastCard
                          key={o.id}
                          order={o}
                          index={i}
                          open={expandedId === o.id}
                          onToggle={() => setExpandedId(expandedId === o.id ? null : o.id)}
                          onInvoice={() => setSheet({ type: 'invoice', id: o.id })}
                          onRate={() => setSheet({ type: 'rate', id: o.id })}
                          onHelp={() => setSheet({ type: 'help', id: o.id })}
                          onRepeat={() => repeatOrder(o)}
                        />
                      ))}
                    </section>
                  )}
                </div>
              )}

              {/* Help Callout */}
              {!isOrdersEmpty && (
                <section className="fade-up w-full mb-6" style={{ animationDelay: '200ms' }}>
                  <div className="flex items-center justify-between gap-2 rounded-[20px] bg-white p-4 shadow-sm">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#ffe08f]">
                        <span className="material-symbols-outlined text-[22px]">support_agent</span>
                      </div>
                      <div className="flex min-w-0 flex-col">
                        <h4 className="truncate text-[15px] font-bold">Need help with an order?</h4>
                        <p className="truncate text-[12px] text-[#5f5e61]">Instant refunds & 24/7 care</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSheet({ type: 'help', id: null })}
                      className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-[#e8e8e6] px-4 text-[13px] font-bold transition active:scale-95"
                    >
                      <span>Chat</span>
                      <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                    </button>
                  </div>
                </section>
              )}
            </div>
          </main>

          {/* ================= BOTTOM NAVIGATION ================= */}
          <div ref={navWrapRef} className="relative z-40 shrink-0" style={navH ? { height: navH } : undefined}>
            <BottomNav />
          </div>
        </div>
      </div>

      {/* ================= SHEETS ================= */}
      {sheet?.type === 'rider' && sheetOrder && <RiderSheet order={sheetOrder} onClose={closeSheet} />}
      {sheet?.type === 'track' && sheetOrder && (
        <TrackSheet order={sheetOrder} now={now} onClose={closeSheet} onRider={() => setSheet({ type: 'rider', id: sheetOrder.id })} />
      )}
      {sheet?.type === 'invoice' && sheetOrder && <InvoiceSheet order={sheetOrder} onClose={closeSheet} onToast={showToast} />}
      {sheet?.type === 'rate' && sheetOrder && (
        <RateSheet
          order={sheetOrder}
          onClose={closeSheet}
          onSave={(rating) => {
            updateOrder(sheetOrder.id, { rating });
            showToast('Thanks for your feedback! 🙏');
          }}
        />
      )}
      {sheet?.type === 'help' && (
        <HelpSheet
          order={sheetOrder}
          onClose={closeSheet}
          onSubmit={(issue) => {
            HandleRaisehelp(sheetOrder.id,issue);
            updateOrder(sheetOrder.id, { helpRequest: { issue, at: Date.now() } });
            closeSheet();
            showToast(`Request raised for #${sheetOrder.id}. we will get back to you soon.`);
          }}
        />
      )}
      {sheet?.type === 'cancel' && sheetOrder && (
        <ConfirmCancel order={sheetOrder} onClose={closeSheet} onConfirm={() => cancelOrder(sheetOrder)} loading={cancelling}  />
      )}

      {/* ================= TOAST ================= */}
      {toast &&
        createPortal(
          <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[10000] flex justify-center px-4">
            <div
              key={toast.key}
              className="toast-in pointer-events-auto flex max-w-full items-center gap-2 rounded-full bg-[#27313f] py-2 pl-3 pr-3 text-[12px] font-semibold text-[#eaf1ff] shadow-lg"
            >
              <span className={`material-symbols-outlined text-[18px] ${toast.type === 'error' ? 'text-[#ff8a80]' : 'text-[#F7D61D]'}`}>
                {toast.type === 'error' ? 'error' : 'check_circle'}
              </span>
              <span className="truncate">{toast.message}</span>
              {toast.action && (
                <button
                  onClick={toast.action.onClick}
                  className="ml-1 rounded-full bg-white/10 px-2.5 py-1 font-bold text-[#F7D61D] transition hover:bg-white/20 active:scale-95"
                >
                  {toast.action.label}
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}