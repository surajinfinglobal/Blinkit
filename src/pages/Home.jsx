import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import headerbg from '../assets/headerbg.webp';
import man from '../assets/man.webp';
import bucket from '../assets/bucket.webp';
import bg from '../assets/bg.webp';


import santa from '../assets/festivals/sweatshirt designs.png';
import OnError from '../assets/Blinkit_Product_Loading_Error.png'
import ServerErrorImage from '../components/ServerErrorImage.jsx'
import NoProduct from '../assets/Blinkit_No_Results.png'
import { useNavigate } from "react-router-dom";
import LocationChip from '../components/LocationChip.jsx';
import { categories } from '../services/homeData.js';
// import SplitFlapText from '../components/SplitFlapText';
import Lenis from 'lenis';

import { searchProducts } from '../services/productApi.js';
import {
  addToCart,
  getCart,
  removeFromCart,
  updateCartQuantity,
} from "../services/cartService";
import PulseSplash from '../components/PulseSplash.jsx';
import { allCategoryIcons } from "../services/homeData";
import { getDistanceAPI } from "../services/distanceService.js";
import { addAddressAPI } from '../services/addressService.js';
import { setSelectedAddress, subscribeToSelectedAddress } from "../services/selectedAddress.js";
import { addFavoriteAPI, getFavoritesAPI, removeFavoriteAPI } from '../services/favoriteService.js';

/* ================= HELPERS ================= */

const MIN_ETA = 6;
const MAX_ETA = 20;
const randomEta = () => Math.floor(Math.random() * (MAX_ETA - MIN_ETA + 1)) + MIN_ETA;
const shuffleProducts = (products) => {
  const shuffled = [...products];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
};
const formatProductPrice = (product) => {
  if (typeof product.priceLabel === "string" && product.priceLabel.trim()) {
    return product.priceLabel;
  }

  const price = Number(product.price);
  if (!Number.isFinite(price)) return "Price unavailable";

  const formattedPrice = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(price);

  return product.unit ? `${formattedPrice} / ${product.unit}` : formattedPrice;
};

const shuffleCategoryIcons = (items) => {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
};

const HOME_CATEGORY_TILES = categories.map((name) => ({
  name,
  image: allCategoryIcons.find((category) => category.name === name)?.src,
}));

const EMPTY_ADDRESS_FORM = {
  house: "",
  apartment: "",
  area: "",
  landmark: "",
  city: "",
  pincode: "",
};

// Address storage (localStorage) – checkout page bhi yahi se padh sakta hai
const ADDR_KEY = "grocery_addresses";
const SEL_KEY = "grocery_selected_address";

const DEFAULT_ADDRESSES = [
  {
    id: "a1",
    label: "Home",
    line: "D-96, Kamla Nagar, near North Campus, DU, New Delhi",
    pincode: "110007",
  },
];

const loadJSON = (key, fallback) => {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
};
const saveJSON = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full / blocked – ignore */
  }
};

const LABEL_ICONS = {
  Home: "home",
  Work: "work",
  Other: "location_on",
  Current: "my_location",
};

/* ================= PRODUCT UI COMPONENTS ================= */

/* ADD button: idle -> loading spinner -> ✓ (1.5s) */
const AddButton = ({ onAdd, variant = "default" }) => {
  const [state, setState] = useState("idle"); // idle | loading | added
  const timer = useRef(null);
  const isFlashButton = variant === "flash";
  useEffect(() => () => clearTimeout(timer.current), []);

  const handleClick = async (e) => {
    e.stopPropagation();
    if (state === "loading") return;
    setState("loading");
    const ok = await onAdd();
    if (ok) {
      setState("added");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setState("idle"), 1500);
    } else {
      setState("idle");
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      onKeyDown={(event) => event.stopPropagation()}
      aria-label="Add to cart"
      className={`flex-shrink-0 flex items-center justify-center font-bold transition-all duration-200 active:scale-90 ${isFlashButton
        ? `h-8 w-8 rounded-full text-[20px] shadow-sm ${state === "added"
          ? "added-pop bg-[#EAF5EC] text-[#0C831F]"
          : "bg-[#0C831F] text-white hover:bg-[#096a19]"
        }`
        : `min-w-[44px] h-7 px-2.5 rounded-lg border text-[10px] ${state === "added"
          ? "added-pop border-[#259535] bg-[#EAF5EC] text-[#0C831F]"
          : "border-[#F7D61D] bg-[#F7D61D]/10 text-gray-800 hover:bg-[#F7D61D]/30"
        }`
        }`}
    >
      {state === "loading" ? (
          <span className={`h-2.5 w-2.5 rounded-full border-2 animate-spin ${isFlashButton ? "border-white/30 border-t-white" : "border-black/20 border-t-black"}`} />
      ) : state === "added" ? (
          <i className={`fa-solid fa-check ${isFlashButton ? "text-[13px]" : "text-[9px]"}`}></i>
      ) : (
        isFlashButton ? "+" : "ADD"
      )}
    </button>
  );
};

const QuantityControl = ({ product, quantity, onUpdateQuantity, isUpdating }) => (
  <div
    className="flex h-7 shrink-0 items-center overflow-hidden rounded-lg bg-[#0C831F] text-white shadow-sm"
    onClick={(event) => event.stopPropagation()}
    onKeyDown={(event) => event.stopPropagation()}
  >
    <button
      type="button"
      aria-label={`Decrease ${product.name} quantity`}
      disabled={isUpdating}
      onClick={() => onUpdateQuantity(product.id, quantity - 1)}
      className="flex h-full w-5 items-center justify-center text-[16px] font-bold transition hover:bg-black/10 active:scale-90 disabled:opacity-60"
    >
      −
    </button>
    <span aria-live="polite" className="min-w-5 text-center text-[11px] font-bold">
      {quantity}
    </span>
    <button
      type="button"
      aria-label={`Increase ${product.name} quantity`}
      disabled={isUpdating}
      onClick={() => onUpdateQuantity(product.id, quantity + 1)}
      className="flex h-full w-5 items-center justify-center text-[16px] font-bold transition hover:bg-black/10 active:scale-90 disabled:opacity-60"
    >
      +
    </button>
  </div>
);

/* Grid ka product card */
const ProductCard = ({
  product,
  index,
  isFav,
  onToggleFav,
  onAdd,
  onSelect,
  renderStars,
  cartQuantity,
  onUpdateQuantity,
  isUpdating,
}) => {
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef(null);

  // Cache se aayi image ke liye onLoad fire nahi hota, isliye check
  useEffect(() => {
    if (imgRef.current?.complete) setLoaded(true);
  }, []);

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onSelect(product)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(product);
        }
      }}
      className="group fade-up flex flex-col bg-white rounded-2xl border border-gray-100 p-2 shadow-sm relative w-full transition-all duration-300 hover:-translate-y-1 hover:shadow-lg active:scale-[0.98]"
      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
    >
      {/* Image & Heart Button */}
      <div className={`relative rounded-xl overflow-hidden aspect-square w-full ${loaded ? "bg-[#f7f8f4]" : "shimmer"}`}>
        <img
          ref={imgRef}
          alt={product.name}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          className={`w-full h-full object-contain p-2 transition-all duration-500 group-hover:scale-110 ${loaded ? "opacity-100" : "opacity-0"
            }`}
          src={product.image}
        />
        <button
          type="button"
          aria-label={`${isFav ? "Remove" : "Add"} ${product.name} ${isFav ? "from" : "to"} favourites`}
          onKeyDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onToggleFav();
          }}
          className={`absolute top-2 right-2 w-7 h-7 bg-white/90 backdrop-blur-sm rounded-full flex items-center justify-center shadow-sm active:scale-90 transition-transform ${isFav ? "text-red-500" : "text-gray-400"
            }`}
        >
          <i
            key={isFav ? "on" : "off"}
            className={`text-[12px] ${isFav ? "fa-solid fa-heart heart-pop" : "fa-regular fa-heart"}`}
          ></i>
        </button>
      </div>

      {/* Details */}
      <div className="flex flex-col flex-1 mt-2 px-0.5">
        <div className="flex items-center space-x-0.5 text-[9px] text-[#E68A2E]">
          {renderStars(product.rating || 4)}
        </div>
        <h3 className="text-[13px] font-semibold text-gray-800 leading-tight mt-1 truncate">
          {product.name}
        </h3>
        <div className="flex items-center justify-between mt-1 gap-1">
          <span className="text-[11px] font-bold text-gray-800 truncate">{formatProductPrice(product)}</span>
          {cartQuantity > 0 ? (
            <QuantityControl
              product={product}
              quantity={cartQuantity}
              onUpdateQuantity={onUpdateQuantity}
              isUpdating={isUpdating}
            />
          ) : (
            <AddButton onAdd={onAdd} />
          )}
        </div>
      </div>
    </article>
  );
};

const ProductSkeleton = () => (
  <article aria-hidden="true" className="flex flex-col rounded-2xl border border-gray-100 bg-white p-2 shadow-sm">
    <div className="shimmer aspect-square w-full rounded-xl" />
    <div className="mt-2 space-y-1.5 px-0.5">
      <div className="shimmer h-2 w-10 rounded" />
      <div className="shimmer h-3 w-full rounded" />
      <div className="flex items-center justify-between gap-1">
        <div className="shimmer h-3 w-12 rounded" />
        <div className="shimmer h-[18px] w-[34px] rounded" />
      </div>
    </div>
  </article>
);

const ProductGrid = ({
  products,
  activeCategory,
  favorites,
  onToggleFavorite,
  onAdd,
  onSelect,
  renderStars,
  scrollRoot,
  loading,
  cartQuantities,
  onUpdateQuantity,
  updatingCartItems,
}) => {
  const [visibleCount, setVisibleCount] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches
      ? 36
      : 18
  );
  const [loadingNext, setLoadingNext] = useState(false);
  const visibleProducts = products.slice(0, visibleCount);
  const skeletonCount = Math.min(6, Math.max(0, products.length - visibleCount));

  useEffect(() => {
    if (!loadingNext) return undefined;
    const timer = setTimeout(() => {
      setVisibleCount((count) => Math.min(count + 18, products.length));
      setLoadingNext(false);
    }, 180);
    return () => clearTimeout(timer);
  }, [loadingNext, products.length]);

  useEffect(() => {
    if (!scrollRoot || loading || visibleCount >= products.length) return undefined;

    const loadWhenNearEnd = () => {
      const remaining =
        scrollRoot.scrollHeight - scrollRoot.scrollTop - scrollRoot.clientHeight;
      if (remaining <= 300) setLoadingNext(true);
    };
    scrollRoot.addEventListener("scroll", loadWhenNearEnd, { passive: true });
    return () => scrollRoot.removeEventListener("scroll", loadWhenNearEnd);
  }, [loading, products.length, scrollRoot, visibleCount]);

  return (
    <div
      key={activeCategory}
      aria-busy={loading || loadingNext}
      className="grid gap-3 pb-4"
      style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}
    >
      {visibleProducts.map((product, index) => (
        <ProductCard
          key={product.id}
          product={product}
          index={index}
          isFav={!!favorites[product.id]}
          onToggleFav={() => onToggleFavorite(product)}
          onAdd={() => onAdd(product)}
          onSelect={onSelect}
          renderStars={renderStars}
          cartQuantity={cartQuantities[String(product.id)] || 0}
          onUpdateQuantity={onUpdateQuantity}
          isUpdating={!!updatingCartItems[String(product.id)]}
        />
      ))}
      {(loading || loadingNext) &&
        Array.from({ length: loading ? 6 : skeletonCount }).map((_, index) => (
          <ProductSkeleton key={`skeleton-${index}`} />
        ))}
    </div>
  );
};

/* Carousel ka chhota card */
const CarouselCard = ({
  product,
  onAdd,
  onSelect,
  cartQuantity,
  onUpdateQuantity,
  isUpdating,
}) => (
  <article
    role="button"
    tabIndex={0}
    onClick={() => onSelect(product)}
    onKeyDown={(event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onSelect(product);
      }
    }}
    className="w-[148px] shrink-0 mr-2.5 bg-white rounded-2xl border border-gray-100 p-2 shadow-sm transition-transform duration-300 hover:-translate-y-1 cursor-pointer"
  >
    <div className="rounded-lg overflow-hidden aspect-[4/3] bg-gray-50">
      <img alt={product.name} loading="lazy" className="w-full h-full object-cover" src={product.image} />
    </div>
    <h3 className="text-[11px] font-semibold text-gray-800 leading-tight mt-1.5 truncate">{product.name}</h3>
    <div className="flex items-center justify-between mt-1 gap-1">
      <span className="text-[10px] font-bold text-gray-800 truncate">{formatProductPrice(product)}</span>
      {cartQuantity > 0 ? (
        <QuantityControl
          product={product}
          quantity={cartQuantity}
          onUpdateQuantity={onUpdateQuantity}
          isUpdating={isUpdating}
        />
      ) : (
        <AddButton onAdd={() => onAdd(product)} />
      )}
    </div>
  </article>
);


const AutoCarousel = ({
  items,
  onAdd,
  onSelect,
  cartQuantities,
  onUpdateQuantity,
  updatingCartItems,
}) => {
  const [paused, setPaused] = useState(false);
  const resumeTimer = useRef(null);
  useEffect(() => () => clearTimeout(resumeTimer.current), []);

  const base = Array.from({ length: 8 }, (_, index) => items[index % items.length]);
  const track = [...base, ...base]; // -50% translate = seamless loop
  const duration = base.length * 8;

  return (
    <div
      className="carousel-mask overflow-hidden"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => {
        clearTimeout(resumeTimer.current);
        setPaused(true);
      }}
      onTouchEnd={() => {
        resumeTimer.current = setTimeout(() => setPaused(false), 1200);
      }}
    >
      <div
        className="carousel-track flex w-max py-1"
        style={{
          animationDuration: `${duration}s`,
          animationPlayState: paused ? "paused" : "running",
        }}
      >
        {track.map((p, i) => (
          <CarouselCard
            key={`${p.id}-${i}`}
            product={p}
            onAdd={onAdd}
            onSelect={onSelect}
            cartQuantity={cartQuantities[String(p.id)] || 0}
            onUpdateQuantity={onUpdateQuantity}
            isUpdating={!!updatingCartItems[String(p.id)]}
          />
        ))}
      </div>
    </div>
  );
};

const FeaturedCategories = () => {
  const [iconSlots, setIconSlots] = useState(() =>
    shuffleCategoryIcons(allCategoryIcons)
      .slice(0, 6)
      .map((item) => ({ ...item, key: Math.random() }))
  );

  useEffect(() => {
    let queue = shuffleCategoryIcons(allCategoryIcons);
    let index = 0;

    const timer = setInterval(() => {
      setIconSlots((previous) => {
        const displayedNames = new Set(previous.map((item) => item.name));
        const next = [...previous];
        const slotIndex = Math.floor(Math.random() * next.length);
        let candidate;

        for (let attempts = 0; attempts < queue.length; attempts += 1) {
          const current = queue[index % queue.length];
          index += 1;
          if (!displayedNames.has(current.name) || attempts === queue.length - 1) {
            candidate = current;
            break;
          }
        }

        if (index % queue.length === 0) queue = shuffleCategoryIcons(allCategoryIcons);
        next[slotIndex] = { ...candidate, key: Math.random() };
        return next;
      });
    }, 1600);

    return () => clearInterval(timer);
  }, []);

  return (
    <section aria-label="Featured categories" className="grid grid-cols-3 gap-2">
      {iconSlots.map((item) => (
        <div
          key={item.key}
          className="icon-jump flex h-[92px] items-center justify-center rounded-2xl border border-gray-100 bg-white shadow-sm"
        >
          <img
            src={item.src}
            alt={item.name}
            loading="lazy"
            className="h-20 w-20 object-contain"
          />
        </div>
      ))}
    </section>
  );
};

const FlashDeals = ({ products, onAdd, onSelect, cartQuantities, onUpdateQuantity, updatingCartItems }) => {
  const [timeLeft, setTimeLeft] = useState(15 * 60);
  useEffect(() => {
    const t = setInterval(() => setTimeLeft((s) => (s > 0 ? s - 1 : 15 * 60)), 1000);
    return () => clearInterval(t);
  }, []);
  const mm = String(Math.floor(timeLeft / 60)).padStart(2, "0");
  const ss = String(timeLeft % 60).padStart(2, "0");
  const deals = (products || []).filter((p) => p.mrp && Number(p.mrp) > Number(p.price)).slice(0, 10);
  const items = deals.length >= 4 ? deals : (products || []).slice(0, 10);
  if (!items.length) return null;

  return (
    <section aria-label="Flash deals" className="fade-up rounded-[26px] border border-[#ffe1df] bg-[#fff4f3] p-2.5">
      <div className="mb-2.5 flex items-center justify-between px-0.5">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ffe2e0] text-[#f04438]">
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
              <path d="M13.2 2.5 5.7 13h5l-.8 8.5L18.3 11h-5.1l1-8.5Z" />
            </svg>
          </span>
          <h2 className="text-[20px] font-extrabold tracking-tight text-gray-900">Flash Deal</h2>
          <span className="rounded-full bg-white/80 px-2 py-1 text-[10px] font-bold tabular-nums text-[#d32f2f]">
            {mm}:{ss}
          </span>
        </div>
      </div>
      <div className="no-scrollbar -mx-0.5 flex gap-2 overflow-x-auto px-0.5 pb-0.5">
        {items.map((p) => {
          const off = p.mrp && Number(p.mrp) > Number(p.price)
            ? Math.round(((Number(p.mrp) - Number(p.price)) / Number(p.mrp)) * 100)
            : null;
          const qty = cartQuantities[String(p.id)] || 0;
          const updating = !!updatingCartItems[String(p.id)];
          return (
            <article
              key={p.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelect(p)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(p);
                }
              }}
              className="w-[min(170px,42vw)] shrink-0 rounded-[18px] border border-[#ffebea] bg-white p-2 shadow-[0_2px_8px_rgba(180,50,50,0.04)] transition-transform duration-200 hover:-translate-y-1 active:scale-[0.98]"
            >
              <div className="relative h-[104px] w-full overflow-hidden rounded-xl bg-white">
                {off && (
                  <span className="absolute right-0.5 top-0.5 z-[1] rounded-full bg-[#ff3b35] px-2 py-1 text-[9px] font-bold text-white">
                    {off}% OFF
                  </span>
                )}
                <img src={p.image} alt={p.name} loading="lazy" className="h-full w-full object-contain p-2" />
              </div>
              <h3 className="mt-1 truncate text-[13px] font-semibold leading-tight text-gray-900">{p.name}</h3>
              {p.unit && <p className="mt-0.5 truncate text-[11px] leading-tight text-gray-500">{p.unit}</p>}
              <div className="mt-1.5 flex items-center justify-between gap-1">
                <div className="min-w-0">
                  <span className="block truncate text-[16px] font-extrabold leading-tight text-[#f04438]">{formatProductPrice({ ...p, unit: "" })}</span>
                  {p.mrp && Number(p.mrp) > Number(p.price) && (
                    <span className="block text-[11px] leading-tight text-gray-400 line-through">
                      ₹{Number(p.mrp).toLocaleString("en-IN")}
                    </span>
                  )}
                </div>
                {qty > 0 ? (
                  <QuantityControl product={p} quantity={qty} onUpdateQuantity={onUpdateQuantity} isUpdating={updating} />
                ) : (
                  <AddButton variant="flash" onAdd={() => onAdd(p)} />
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
const AddressField = ({ label, required, error, children }) => (
  <label className="block">
    <span className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-gray-600">
      {label}
      {required ? (
        <span className="text-red-500">*</span>
      ) : (
        <span className="font-normal text-gray-400">(optional)</span>
      )}
    </span>
    {children}
    {error && (
      <span role="alert" className="mt-1 block text-[10px] text-red-500">
        {error}
      </span>
    )}
  </label>
);

const GroceryApp = () => {
  const navigate = useNavigate();
  const [apiProducts, setApiProducts] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [productScrollRoot, setProductScrollRoot] = useState(null);
  const productScrollContentRef = useRef(null);

  useEffect(() => {
    const content = productScrollContentRef.current;
    if (!productScrollRoot || !content) return undefined;

    const lenis = new Lenis({
      wrapper: productScrollRoot,
      content,
      autoRaf: true,
      lerp: 0.25,
    });

    return () => lenis.destroy();
  }, [productScrollRoot]);

  // ---- State ----
  const [activeCategory, setActiveCategory] = useState("All");
  const [favorites, setFavorites] = useState({});
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!localStorage.getItem("token")) return undefined;
    let active = true;

    getFavoritesAPI()
      .then((favoriteIds) => {
        if (!active) return;
        setFavorites(
          Object.fromEntries(favoriteIds.map((id) => [String(id), true]))
        );
      })
      .catch((error) => {
        // console.error("Favourites load error:", error);
      });

    return () => {
      active = false;
    };
  }, []);

  // ---- Location state ----
  const [addresses, setAddresses] = useState(() => loadJSON(ADDR_KEY, DEFAULT_ADDRESSES));
  const [selectedId, setSelectedId] = useState(() => loadJSON(SEL_KEY, "a1"));
  const [showSheet, setShowSheet] = useState(false);
  const [sheetView, setSheetView] = useState("list"); // 'list' | 'add'
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState("");
  const [newLabel, setNewLabel] = useState("Home");
  // const [newLine, setNewLine] = useState("");
  // const [newPincode, setNewPincode] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});


  const selectedAddress = addresses.find((a) => a.id === selectedId) || addresses[0] || null;
  const productSearchText = searchQuery.trim();
  const productSearchKey = JSON.stringify([activeCategory, productSearchText]);

  useEffect(() => {
    let active = true;

    const loadProducts = async () => {
      setApiProducts({ key: productSearchKey, products: [], loading: true });

      try {
        const categoriesToLoad =
          activeCategory === "All" ? categories : [activeCategory];
        const results = await Promise.allSettled(
          categoriesToLoad.map((category) =>
            searchProducts(productSearchText || category)
          )
        );
        const products = results
          .filter((result) => result.status === "fulfilled")
          .flatMap((result) => result.value);
        const uniqueProducts = [
          ...new Map(products.map((product) => [product.id, product])).values(),
        ];
        if (uniqueProducts.length === 0 && results.every((result) => result.status === "rejected")) {
          throw results[0].reason;
        }
        const displayProducts =
          activeCategory === "All"
            ? shuffleProducts(uniqueProducts)
            : uniqueProducts;

        if (active) {
          setApiProducts({
            key: productSearchKey,
            products: displayProducts,
            loading: false,
          });
        }
      } catch (error) {
        // console.error("Could not load products from QuickCommerce:", error);
        if (active) {
          setApiProducts({
            key: productSearchKey,
            products: [],
            loading: false,
            error: true,
            errorMessage: error.message || "Products could not be loaded. Please try again.",
          });
        }
      }
    };

    const timer = setTimeout(loadProducts, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activeCategory, productSearchKey, productSearchText]);


  const [form, setForm] = useState(EMPTY_ADDRESS_FORM);
  const updateField = (field, value) => {
    const cleanValue = field === "pincode"
      ? value.replace(/\D/g, "").slice(0, 6)
      : value;

    setForm((prev) => ({ ...prev, [field]: cleanValue }));

    setFieldErrors((prev) => {
      if (!prev[field]) return prev; // Agar koi error nahi, toh naya object mat banao
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };


  // ---- Delivery ETA (random, location change hone par dobara random) ----
  const [eta, setEta] = useState(randomEta);
  useEffect(() => {
    setEta(randomEta());
  }, [selectedAddress?.id]);

  // Addresses + selection ko save karo
  useEffect(() => {
    saveJSON(ADDR_KEY, addresses);
  }, [addresses]);
  useEffect(() => {
    setSelectedAddress(selectedAddress);
  }, [selectedAddress]);

  useEffect(() => subscribeToSelectedAddress((address) => {
    if (!address) {
      setSelectedId(null);
      return;
    }

    setAddresses((current) => {
      const existing = current.find((entry) => entry.id === address.id);
      if (
        existing &&
        existing.label === address.label &&
        existing.line === address.line &&
        existing.pincode === address.pincode &&
        existing.lat === address.lat &&
        existing.lng === address.lng
      ) {
        return current;
      }
      return existing
        ? current.map((entry) => (entry.id === address.id ? address : entry))
        : [address, ...current];
    });
    setSelectedId(address.id);
  }), []);

  // Fonts & Icons load karna
  useEffect(() => {
    const links = [
      "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap",
      "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
    ];
    const added = links.map((href) => {
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = href;
      document.head.appendChild(l);
      return l;
    });
    return () => added.forEach((l) => l.remove());
  }, []);

  const toggleFavorite = async (id, productName) => {
    const isCurrentlyFav = !!favorites[id];

    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
    if (isCurrentlyFav) {
      showToast(`removed from favourites`, { type: "error" });
    } else {
      showToast(`added to favourites ❤️`);
    }
    try {
      if (isCurrentlyFav) {
        await removeFavoriteAPI(id);
      } else {
        await addFavoriteAPI(id);
      }
    } catch (error) {
      // console.error('Favourite API error:', error);
      setFavorites((prev) => ({ ...prev, [id]: isCurrentlyFav }));
      showToast(error.message || 'Could not update your favourites.', { type: 'error' });
    }
  };


  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  const [cartSummary, setCartSummary] = useState({ count: 0, total: 0 });
  const [cartQuantities, setCartQuantities] = useState({});
  const [updatingCartItems, setUpdatingCartItems] = useState({});

  const refreshCartSummary = async () => {
    try {
      const data = await getCart();
      const items = data?.items || [];
      setCartQuantities(
        Object.fromEntries(
          items.map((item) => [String(item.productId ?? item.id), Number(item.qty) || 1])
        )
      );
      setCartSummary({
        count: items.reduce((sum, item) => sum + (Number(item.qty) || 1), 0),
        total: items.reduce(
          (sum, item) =>
            sum + (Number(item.price) || Number(item.basePrice) || 0) * (Number(item.qty) || 1),
          0
        ),
      });
    } catch (error) {
      // console.error("Cart summary load error:", error);
    }
  };

  const handleUpdateCartQuantity = async (productId, nextQuantity) => {
    const id = String(productId);
    if (updatingCartItems[id]) return;

    setUpdatingCartItems((current) => ({ ...current, [id]: true }));
    setCartQuantities((current) => {
      if (nextQuantity > 0) return { ...current, [id]: nextQuantity };
      const updated = { ...current };
      delete updated[id];
      return updated;
    });

    try {
      if (nextQuantity > 0) {
        await updateCartQuantity(id, nextQuantity);
      } else {
        await removeFromCart(id);
      }
      await refreshCartSummary();
    } catch (error) {
      // console.error("Cart quantity update error:", error);
      showToast(error.message || "Cart quantity could not be updated.", { type: "error" });
      await refreshCartSummary();
    } finally {
      setUpdatingCartItems((current) => {
        const updated = { ...current };
        delete updated[id];
        return updated;
      });
    }
  };

  useEffect(() => {
    refreshCartSummary();
  }, []);

  const showToast = (message, { type = "success", action = null } = {}) => {
    clearTimeout(toastTimer.current);
    setToast({ message, type, action, key: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), action ? 3500 : 2200);
  };

  // ---- Voice search (Web Speech API) ----
  const SpeechRecognition =
    typeof window !== "undefined"
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;
  const recognitionRef = useRef(null);
  const searchInputRef = useRef(null);
  const [listening, setListening] = useState(false);

  useEffect(() => {
    if (listening || searchQuery) {
      if (searchInputRef.current && !searchQuery && !listening) searchInputRef.current.placeholder = "Search ";
      return undefined;
    }
    const words = [...new Set(allCategoryIcons.map((s) => s.name))];
    let wordIndex = 0;
    let charIndex = 0;
    let deleting = false;
    let timer;
    const setPlaceholder = (value) => {
      if (searchInputRef.current && !searchQuery && !listening) searchInputRef.current.placeholder = value;
    };

    const tick = () => {
      if (searchQuery || listening) return;
      const word = words[wordIndex % words.length];
      if (!deleting) {
        charIndex += 1;
        setPlaceholder(`Search ${word.slice(0, charIndex)}`);
        if (charIndex === word.length) {
          deleting = true;
          timer = setTimeout(tick, 1500);
          return;
        }
        timer = setTimeout(tick, 55);
      } else {
        charIndex -= 1;
        setPlaceholder(`Search ${word.slice(0, charIndex)}`);
        if (charIndex <= 0) {
          deleting = false;
          wordIndex = (wordIndex + 1) % words.length;
          timer = setTimeout(tick, 450);
          return;
        }
        timer = setTimeout(tick, 30);
      }
    };

    timer = setTimeout(tick, 500);
    return () => clearTimeout(timer);
  }, [listening, searchQuery]);

  useEffect(() => () => recognitionRef.current?.abort?.(), []);

  const toggleVoiceSearch = () => {
    if (!SpeechRecognition) {
      showToast("Voice search is not supported in this browser.", { type: "error" });
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = "en-IN"; // Hindi ke liye "hi-IN"
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => setListening(true);
    rec.onresult = (e) => {
      const text = Array.from(e.results)
        .map((r) => r[0].transcript)
        .join("")
        .replace(/[.,!?]+$/, "");
      setSearchQuery(text);
    };
    rec.onerror = (e) => {
      setListening(false);
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        showToast("Allow microphone access to use voice search.", { type: "error" });
      } else if (e.error === "no-speech") {
        showToast("No speech detected. Please try again.", { type: "error" });
      }
    };
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  // true/false return karta hai taaki ADD button apna ✓ animation dikha sake
  const handleAddToCart = async (product) => {
    try {
      await addToCart(product);
      await refreshCartSummary();
      showToast(`added to cart`);
      return true;
    } catch (error) {
      // console.error('Add to cart error:', error);
      showToast('Could not add the product to your cart. Please try again.', { type: "error" });
      return false;
    }
  };

  const closeSheet = () => {
    if (locating) return;
    setShowSheet(false);
  };

  const selectAddress = (id) => {
    setSelectedId(id);
    setShowSheet(false);
  };

  const deleteAddress = (id) => {
    const rest = addresses.filter((a) => a.id !== id);
    setAddresses(rest);
    if (selectedId === id) setSelectedId(rest[0]?.id ?? null);
  };
  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocError("Your browser does not support location services. Enter your address manually.");
      return;
    }
    setLocating(true);
    setLocError("");

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        let line = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
        let pincode = "";

        // Free reverse-geocoding (OpenStreetMap Nominatim). Production mein Google/Mapbox use karna.
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`
          );
          const data = await res.json();
          if (data?.display_name) line = data.display_name;
          if (data?.address?.postcode) {
            pincode = String(data.address.postcode).replace(/\D/g, "").slice(0, 6);
          }
        } catch {
          /* network fail – coordinates hi dikha denge */
        }

        const current = {
          id: "current",       // Fixed ID taaki duplicate na ho
          label: "Current",    // Label
          line,
          pincode,
          lat: latitude,
          lng: longitude,
        };
        setAddresses((prev) => [current, ...prev.filter((a) => a.id !== "current")]);
        setSelectedId("current"); // Select karo
        setLocating(false);
        setShowSheet(false);
      },
      (err) => {
        setLocating(false);
        setLocError(
          err.code === 1
            ? "Location permission denied. Allow it in your browser settings or enter your address manually."
            : "Could not determine your location. Please try again or enter your address manually."
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };



  const saveNewAddress = async () => {

    const errors = {};
    if (!form.house.trim()) errors.house = "House / flat number is required.";
    if (!form.area.trim()) errors.area = "Area / street is required.";
    if (!form.city.trim()) errors.city = "City is required.";
    if (!/^\d{6}$/.test(form.pincode)) errors.pincode = "Enter a valid 6-digit PIN code.";

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError("Some fields are invalid. Please check them.");
      return;
    }

    setFieldErrors({});
    setFormError("");

    const addressPayload = {
      label: newLabel,
      houseNo: form.house.trim(),
      floor: form.apartment.trim(),
      area: form.area.trim(),
      landmark: form.landmark.trim(),
      city: form.city.trim(),
      pincode: form.pincode,
    };


    try {
      setSaving(true);

      // API Call
      const response = await addAddressAPI(addressPayload);
      // console.log(" API Response:", response);

      const saved = response.address;
      // console.log(" Address saved in DB:", saved);

      // ---- UI ke liye local address object ----
      const line = `${form.house}, ${form.area}, ${form.city} - ${form.pincode}`;

      const addr = {
        id: saved?._id || `a${Date.now()}`,
        label: newLabel,
        line,
        pincode: form.pincode,
      };

      // Local state mein add karo aur select karo
      setAddresses((prev) => [...prev, addr]);
      setSelectedId(addr.id);

      // Form reset
      setForm(EMPTY_ADDRESS_FORM);
      setNewLabel("Home");
      setShowSheet(false);

      showToast("Address saved successfully");
    } catch (error) {
      setFormError(error.message || "Could not save the address. Please try again.");
      showToast(error.message || "Could not save the address. Please try again.", { type: "error" });
    } finally {
      setSaving(false);
    }
  };


  const calculateDeliveryDistance = async () => {
    try {
      const result = await getDistanceAPI({
        startLat: 23.0331,
        startLng: 72.5714,
        endLat: 22.9734,
        endLng: 72.5841,
      });

      // console.log("Road distance:", result.distanceKm, "km");
      // console.log("Travel time:", result.durationMinutes, "minutes");

      return result; // Important: result return karo
    } catch (error) {
      // console.error("Distance error:", error.message);
      return null;
    }
  };

  // try {
  //     const result = await getDistanceAPI({
  //       // Delivery store ke coordinates
  //       startLat: STORE_LAT,
  //       startLng: STORE_LNG,

  //       // Selected customer address ke coordinates
  //       endLat: customerAddress.lat,
  //       endLng: customerAddress.lng,
  const handleCalculateDistance = async () => {
    const result = await calculateDeliveryDistance();

    if (result) {
      setDistance(result.distanceKm);
      setTravelTime(result.durationMinutes);
    }
  };

  // const result = await calculateDeliveryDistance(selectedAddress);

  // if (result) {
  //   setDistance(result.distanceKm);
  //   setTravelTime(result.durationMinutes);
  // }

  // ---- Star renderer ----
  const renderStars = (rating) =>
    Array.from({ length: 5 }).map((_, i) => (
      <i
        key={i}
        className={
          i < rating
            ? "fa-solid fa-star"
            : "fa-regular fa-star text-gray-300"
        }
      />
    ));

  // Carousel ke liye poori category ka (unchanged) data
  const currentApiProducts =
    apiProducts?.key === productSearchKey
      ? apiProducts.products
      : null;
  const categoryProducts = currentApiProducts || [];
  const apiProductsLoading =
    apiProducts?.key !== productSearchKey || apiProducts.loading;
  const apiProductsError =
    apiProducts?.key === productSearchKey && apiProducts.error;

  const currentProducts = categoryProducts.filter((product) =>
    product.name.toLowerCase().includes(productSearchText.toLowerCase())
  );

  const inputCls =
    "w-full border border-gray-200 rounded-lg px-3 py-2.5 text-[13px] text-gray-800 outline-none focus:border-[#F7D61D] focus:ring-1 focus:ring-[#F7D61D] transition";


  if (apiProducts === null && apiProductsLoading) {
    return <PulseSplash />;
  }
  return (
    <>
      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        body { -webkit-tap-highlight-color: transparent; }
        @keyframes sheetUp {
          from { transform: translateY(100%); }
          to   { transform: translateY(0); }
        }
        .sheet-up { animation: sheetUp 0.25s ease-out; }

        @keyframes iconJump {
          0%   { transform: translateY(0) scale(1); }
          35%  { transform: translateY(-10px) scale(1.08); }
          55%  { transform: translateY(0) scale(1); }
          75%  { transform: translateY(-4px); }
          100% { transform: translateY(0); }
        }
        .icon-jump { animation: iconJump 0.55s ease; }

        /* backwards fill: animation ke baad hover transform kaam karta rahe */
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(14px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .fade-up { animation: fadeUp 0.45s ease-out backwards; }

        @keyframes shimmer {
          0%   { background-position: 100% 0; }
          100% { background-position: -100% 0; }
        }
        .shimmer {
          background: linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 37%, #f3f4f6 63%);
          background-size: 400% 100%;
          animation: shimmer 1.4s ease infinite;
        }

        /* Auto carousel: track = items + items, isliye -50% par seamless loop */
        @keyframes marquee {
          from { transform: translateX(0); }
          to   { transform: translateX(-50%); }
        }
        .carousel-track { animation: marquee 30s linear infinite; will-change: transform; }
        .carousel-mask {
          -webkit-mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
          mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
        }

        @keyframes heartPop {
          0%   { transform: scale(1); }
          40%  { transform: scale(1.7); }
          100% { transform: scale(1); }
        }
        .heart-pop { animation: heartPop 0.35s ease-out; }

        @keyframes addedPop {
          0%   { transform: scale(0.8); }
          60%  { transform: scale(1.15); }
          100% { transform: scale(1); }
        }
        .added-pop { animation: addedPop 0.3s ease-out; }

        @keyframes toastIn {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .toast-in { animation: toastIn 0.25s ease-out; }

        @keyframes floaty {
          0%, 100% { transform: translateY(0); }
          50%      { transform: translateY(-6px); }
        }
        .floaty { animation: floaty 2.6s ease-in-out infinite; }

        /* ---------- Top bar animations ---------- */
        @keyframes headerIn {
          from { opacity: 0; transform: translateY(-14px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .header-in { animation: headerIn 0.5s cubic-bezier(.2,.8,.2,1) backwards; }

        @keyframes etaFlip {
          from { opacity: 0; transform: translateY(10px) scale(0.9); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        .eta-flip { animation: etaFlip 0.35s ease-out; }

        @keyframes pinDrop {
          0%, 100% { transform: translateY(0); }
          30%      { transform: translateY(-5px); }
          55%      { transform: translateY(0); }
          70%      { transform: translateY(-2px); }
        }
        .pin-drop { animation: pinDrop 1.8s ease-in-out infinite; }

        @keyframes chipShine {
          0%   { transform: translateX(-120%); }
          60%, 100% { transform: translateX(220%); }
        }
        .chip-shine::after {
          content: ""; position: absolute; inset: 0; width: 40%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,.45), transparent);
          animation: chipShine 3.5s ease-in-out infinite; pointer-events: none;
        }

        @keyframes micPulse {
          0%   { box-shadow: 0 0 0 0 rgba(239,68,68,.55); }
          100% { box-shadow: 0 0 0 12px rgba(239,68,68,0); }
        }
        .mic-pulse { animation: micPulse 1.1s ease-out infinite; }

        @keyframes bars {
          0%, 100% { transform: scaleY(.35); }
          50%      { transform: scaleY(1); }
        }
        .voice-bar { animation: bars .8s ease-in-out infinite; transform-origin: center; }

        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .fade-in { animation: fadeIn .2s ease-out; }

        @keyframes listIn {
          from { opacity: 0; transform: translateX(-12px); }
          to   { opacity: 1; transform: translateX(0); }
        }
        .list-in { animation: listIn .35s ease-out backwards; }

        @keyframes ringPulse {
          0%   { box-shadow: 0 0 0 0 rgba(0,0,0,.18); }
          100% { box-shadow: 0 0 0 10px rgba(0,0,0,0); }
        }
        .ring-pulse { animation: ringPulse 2.4s ease-out infinite; }

        @media (prefers-reduced-motion: reduce) {
          .fade-up, .shimmer, .heart-pop, .added-pop, .toast-in, .floaty,
          .header-in, .eta-flip, .pin-drop, .chip-shine::after, .mic-pulse, .icon-jump,
          .voice-bar, .fade-in, .list-in, .ring-pulse { animation: none !important; }
          .carousel-track { animation: none !important; }
          .carousel-mask { overflow-x: auto !important; -webkit-mask-image: none; mask-image: none; }
        }
      `}</style>

      <div data-marker="HOME-ROOT" className="bg-gray-100 flex justify-center items-start min-h-screen text-gray-800 antialiased font-sans select-none">
        <div className="relative w-full max-w-[auto] h-[100dvh] sm:h-[932px] max-h-screen bg-white shadow-2xl overflow-hidden flex flex-col justify-between">

          {/* ---------- Top Header ---------- */}
          <header className="relative z-10 shrink-0 rounded-b-[30px] bg-cover bg-center bg-no-repeat  px-4 pb-8 pt-3 text-black shadow-sm" style={{ backgroundImage: `url(${headerbg})` }}>
            <span aria-hidden="true" className="pointer-events-none absolute -left-3 top-12 h-12 w-6 rotate-[-35deg] rounded-full bg-lime-600/20" />
            <span aria-hidden="true" className="pointer-events-none absolute -right-2 top-20 h-10 w-5 rotate-[35deg] rounded-full bg-lime-700/20" />

            <div className="relative z-[1] flex items-center justify-between gap-2">
              <div className="header-in flex min-w-0 items-center gap-2.5" style={{ animationDelay: "0ms" }}>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F5D735]">
                  <span className="material-symbols-outlined text-[25px] text-black">location_on</span>
                </div>
                <div className="flex min-w-0 flex-col">
                  <span className="text-[12px] font-semibold leading-none text-black/75">Delivering to</span>
                  <span key={eta} className="eta-flip mt-1 flex items-center gap-1 text-[23px] font-black leading-none tracking-tight">
                    15 Minutes
                    <span className="material-symbols-outlined text-[20px] text-amber-600">bolt</span>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate("/account")}
                aria-label="Open profile"
                className="header-in ring-pulse z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/90 shadow-sm transition-transform duration-200 hover:scale-105 active:scale-90"
                style={{ animationDelay: "80ms" }}
              >
                <span className="material-symbols-outlined text-[24px] leading-none text-black">person</span>
              </button>
            </div>

            <div className="relative z-[1] mt-3 mb-2">
              <LocationChip className="!mt-0 !max-w-[calc(100%-7.5rem)] !bg-white/55 hover:!bg-white/75" />
              <img
                src={man}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-4 right-8 z-20 h-[76px] w-auto select-none object-contain drop-shadow-md"
              />
            </div>

            <div className="header-in absolute -bottom-6 left-4 right-4 z-20 flex items-center transition-transform duration-200 focus-within:scale-[1.015]" style={{ animationDelay: "200ms" }}>
              <i className="fa-solid fa-magnifying-glass absolute left-5 text-gray-500 text-base"></i>
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  listening
                    ? "Listening"
                    : searchQuery
                      ? `Search ${activeCategory === "All" ? "products" : `in ${activeCategory}`}`
                      : "Search for products..."
                }
                className="h-12 w-full rounded-full border border-black/5 bg-white pl-12 pr-20 text-sm text-gray-800 shadow-lg placeholder:text-gray-400 placeholder:transition-opacity placeholder:duration-150 focus:outline-none"
              />

              {/* Clear */}
              {searchQuery && !listening && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-12 flex h-7 w-7 items-center justify-center text-gray-400 hover:text-gray-700 fade-in"
                >
                  <i className="fa-solid fa-xmark text-sm"></i>
                </button>
              )}

              {/* Mic */}
              <button
                type="button"
                onClick={toggleVoiceSearch}
                aria-label={listening ? "Stop voice search" : "Start voice search"}
                aria-pressed={listening}
                className={`absolute right-2 flex h-9 w-9 items-center justify-center rounded-full transition-all duration-200 active:scale-90 ${listening ? "bg-red-500 text-white mic-pulse" : "text-gray-500 hover:bg-gray-100"
                  }`}
              >
                {listening ? (
                  <span className="flex items-center gap-[2px] h-3.5">
                    {[0, 1, 2].map((i) => (
                      <span key={i} className="voice-bar w-[3px] h-full rounded-full bg-white" style={{ animationDelay: `${i * 0.15}s` }} />
                    ))}
                  </span>
                ) : (
                  <i className="fa-solid fa-microphone text-sm"></i>
                )}
              </button>
            </div>
          </header>


          {/* ---------- Scrollable Content ---------- */}
          <main
            ref={setProductScrollRoot}
            className={`min-h-0 flex-1 overflow-y-auto no-scrollbar ${apiProductsError ? "flex items-center justify-center p-4" : "px-4 pb-24 pt-10"}`}
          >
            {apiProductsError ? (
              <div ref={productScrollContentRef} className="flex h-full w-full items-center justify-center">
                 <ServerErrorImage
                  alt="Server Error"
                  className="h-auto w-full max-w-[420px] mix-blend-multiply"
                />
              </div>
            ) : (
            <div ref={productScrollContentRef} className="space-y-5">
              <section
                className="relative  min-h-[110px] max-h-[150px] overflow-hidden rounded-[26px] bg-cover bg-center bg-no-repeat px-4 py-2.5"
                style={{ backgroundImage: `url(${bg})` }}
              >
                <div className="relative z-[1] max-w-[50%]">
                  <h1 className="text-[15px] font-extrabold leading-[1.15] tracking-tight text-[#175b18]">
                    <span className="block">Fresh Groceries</span>
                    <span className="block">Delivered in <span className="text-[#287d1e]">10 Minutes</span></span>
                  </h1>
                  
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory("All");
                      setSearchQuery("");
                    }}
                    className="mt-2.5 inline-flex h-6 items-center gap-1 rounded-full bg-[#0C831F] px-3 text-[10px] font-bold text-white shadow-sm transition hover:bg-[#096b19] active:scale-95"
                  >
                    Shop Now
                    <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                  </button>
                </div>
                <img
                  src={bucket}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 right-[4%] z-0 h-[100px] w-1/2 object-contain object-bottom"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[4%] top-[23%] z-[2] flex h-[48px] w-[48px] rotate-[7deg] flex-col items-center justify-center bg-[#ffd139] text-[9px] font-black leading-[1.05] text-[#172554] shadow-md ring-2 ring-white"
                  style={{ clipPath: "polygon(50% 0%, 62% 9%, 78% 3%, 85% 18%, 100% 25%, 93% 42%, 100% 56%, 87% 68%, 91% 84%, 72% 87%, 60% 100%, 46% 92%, 29% 99%, 22% 84%, 5% 80%, 10% 62%, 0% 50%, 10% 38%, 5% 20%, 23% 17%, 33% 4%)" }}
                >
                  <span>Best</span>
                  <span>Prices</span>
                </div>
              </section>

              <FeaturedCategories />

                <section aria-label="Shop by category">
                  <div className="mb-2 flex items-center justify-between px-0.5">
                    <h2 className="text-[15px] font-extrabold tracking-tight text-gray-900">Shop by category</h2>
                  </div>
                  <nav className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                    {[{ name: "All", image: null }, ...HOME_CATEGORY_TILES].map((category) => {
                      const isActive = activeCategory === category.name;
                      return (
                        <button
                          key={category.name}
                          type="button"
                          aria-pressed={isActive}
                          onClick={(event) => {
                            setActiveCategory(category.name);
                            setSearchQuery("");
                            event.currentTarget.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
                          }}
                          className={`flex w-[88px] shrink-0 flex-col items-center gap-1.5 rounded-2xl border px-2 py-2 transition-all active:scale-95 ${
                            isActive
                              ? "border-[#0C831F]  shadow-sm"
                              : "border-gray-100 bg-white hover:border-gray-200 hover:bg-gray-50"
                          }`}
                        >
                          <span className="flex h-16 w-16 items-center justify-center">
                            {category.image ? (
                              <img src={category.image} alt="" loading="lazy" className="h-full w-full object-contain" />
                            ) : (
                              <span className="material-symbols-outlined text-[42px] text-[#0C831F]">apps</span>
                            )}
                          </span>
                          <span className="w-full truncate text-center text-[10px] font-bold text-gray-700">
                            {category.name}
                          </span>
                        </button>
                      );
                    })}
                  </nav>
                </section>
                      {/* <SplitFlapText
                      flipDuration={0.12}
                      stagger={0.06}
                      cycleDelay={2400}
                      charset="alphanumeric"
                      flipsPerChar={8}
                      order="left"
                      align="left"
                      tileStyle="board"
                      glare={0}
                      depth={0.5}
                      tileRadius={8}
                      gap={6}
                      fontSize={52}
                      loop
                      padTo={12}
                      intro
                    /> */}
              {!searchQuery && categoryProducts.length > 0 && (
                <FlashDeals
                  products={categoryProducts}
                  onAdd={handleAddToCart}
                  onSelect={setSelectedProduct}
                  cartQuantities={cartQuantities}
                  onUpdateQuantity={handleUpdateCartQuantity}
                  updatingCartItems={updatingCartItems}
                />
              )}

              {/* Products Section */}
              <section className="pt-1 overflow-x-hidden"> 
                {!searchQuery && categoryProducts.length > 0 && (
                  <div key={`carousel-${activeCategory}`} className="mb-4 fade-up">
                    <div className="mb-2 flex items-center justify-between px-1">
                      <h2 className="flex items-center gap-2 text-[15px] font-extrabold tracking-tight text-gray-900">
                        <span className="relative flex h-2 w-2">
                          <span className="absolute inline-flex h-full w-full rounded-full bg-[#F7D61D] opacity-75 animate-ping"></span>
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-[#F7D61D]"></span>
                        </span>
                        {activeCategory === "All" ? "Quick add" : `Popular in ${activeCategory}`}
                      </h2>
                      <span className="text-[10px] font-medium text-gray-400">Hold to pause</span>
                    </div>

                    <AutoCarousel
                      items={categoryProducts}
                      onAdd={handleAddToCart}
                      onSelect={setSelectedProduct}
                      cartQuantities={cartQuantities}
                      onUpdateQuantity={handleUpdateCartQuantity}
                      updatingCartItems={updatingCartItems}
                    />

                  </div>
                )}


                <div className="mb-3 flex items-baseline justify-between px-1">
                  <h2 className="text-[17px] font-extrabold tracking-tight text-gray-900">
                    {activeCategory === "All" ? "All Products" : activeCategory}
                  </h2>
                  <span className="text-[11px] text-gray-500 font-medium">
                    {currentProducts.length} items
                  </span>
                </div>

                {currentProducts.length === 0 && apiProductsLoading ? (
                  <div
                    aria-busy="true"
                    className="grid gap-3 pb-4"
                    style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}
                  >
                    {Array.from({ length: 12 }, (_, index) => (
                      <ProductSkeleton key={`loading-skeleton-${index}`} />
                    ))}
                  </div>
                ) : currentProducts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center  text-center fade-up">

                    <h3 className="text-[16px] font-bold text-gray-800">
                      {apiProductsLoading
                        ? "Loading products..."
                        : apiProductsError
                          ? (<img
                            src={OnError}
                            alt="Product not loaded"
                            className="w-full max-w-md h-100 object-contain"
                          />)
                          : (<img
                            src={categoryProducts.length === 0 ? OnError : NoProduct}
                            alt={categoryProducts.length === 0 ? "Products unavailable" : "No products found"}
                            className="w-full max-w-md h-100 object-contain"
                          />)}
                    </h3>
                    <p className="text-[13px] text-gray-500 mt-1 max-w-[200px]">
                      {apiProductsLoading
                        ? "Please wait while we fetch products."
                        : apiProductsError
                          ? apiProducts.errorMessage
                          : "Try searching for something else."}
                    </p>
                  </div>
                ) : (
                  <ProductGrid
                    key={productSearchKey}
                    products={currentProducts}
                    activeCategory={activeCategory}
                    favorites={favorites}
                    onToggleFavorite={(product) => toggleFavorite(product.id, product.name)}
                    onAdd={handleAddToCart}
                    onSelect={setSelectedProduct}
                    renderStars={renderStars}
                    scrollRoot={productScrollRoot}
                    loading={apiProductsLoading}
                    cartQuantities={cartQuantities}
                    onUpdateQuantity={handleUpdateCartQuantity}
                    updatingCartItems={updatingCartItems}
                  />
                )}
              </section>
            </div>
            )}
          </main>

          {!apiProductsError && (
            <>
          {cartSummary.count > 0 && (
            <div
              className="fixed inset-x-0 z-[90] px-2"
              style={{
                bottom: "calc(56px + env(safe-area-inset-bottom, 0px) + 8px)",
              }}
            >
              <button
                type="button"
                onClick={() => navigate("/cart")}
                aria-label={`View cart with ${cartSummary.count} items`}
                className=" mx-auto flex h-[58px] w-full mb-8 max-w-[300px] items-center rounded-2xl bg-[#0C831F] px-3 text-left text-white shadow-[0_6px_18px_rgba(12,131,31,0.28)] transition-[width,transform] duration-300 active:scale-[0.98]"
              >

                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/15">
                  <span className="material-symbols-outlined text-[22px]">shopping_bag</span>
                </span>
                <span className="ml-3 flex min-w-0 flex-col">
                  <span className="text-[10px] font-bold leading-4 uppercase tracking-wide text-white/80">
                    {cartSummary.count} {cartSummary.count === 1 ? "ITEM" : "ITEMS"}
                  </span>
                  <span className="text-[17px] font-bold leading-5">
                    ₹{Math.round(cartSummary.total).toLocaleString("en-IN")}
                  </span>
                </span>
                <span className="ml-auto flex items-center gap-1 text-[14px] font-bold">
                  View Cart
                  <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
                </span>
              </button>
            </div>
          )}


          {selectedProduct &&
            createPortal(
              <div
                className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
                onClick={() => setSelectedProduct(null)}
              >
                <section
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="product-details-title"
                  className="w-full max-w-md overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="relative aspect-square w-full max-h-[45dvh] bg-gray-50">
                    {selectedProduct.image && (
                      <img
                        src={selectedProduct.image}
                        alt={selectedProduct.name}
                        className="h-full w-full object-contain"
                      />
                    )}
                    <button
                      type="button"
                      aria-label="Close product details"
                      onClick={() => setSelectedProduct(null)}
                      className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-gray-700 shadow"
                    >
                      <span className="material-symbols-outlined">close</span>
                    </button>
                  </div>
                  <div className="p-5">
                    {selectedProduct.category && (
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                        {selectedProduct.category}
                      </p>
                    )}
                    <h2 id="product-details-title" className="mt-1 text-xl font-bold text-gray-900">
                      {selectedProduct.name}
                    </h2>
                    {selectedProduct.brand && (
                      <p className="mt-1 text-sm text-gray-500">{selectedProduct.brand}</p>
                    )}
                    <p className="mt-2 text-lg font-bold text-gray-900">
                      {formatProductPrice(selectedProduct)}
                      {selectedProduct.mrp && (
                        <span className="ml-2 text-sm font-normal text-gray-400 line-through">
                          {new Intl.NumberFormat("en-IN", {
                            style: "currency",
                            currency: "INR",
                            maximumFractionDigits: 2,
                          }).format(selectedProduct.mrp)}
                        </span>
                      )}
                    </p>
                    {selectedProduct.description && (
                      <p className="mt-3 text-sm leading-relaxed text-gray-600">
                        {selectedProduct.description}
                      </p>
                    )}

                    <div className="mt-5">
                      {cartQuantities[String(selectedProduct.id)] > 0 ? (
                        <QuantityControl
                          product={selectedProduct}
                          quantity={cartQuantities[String(selectedProduct.id)]}
                          onUpdateQuantity={handleUpdateCartQuantity}
                          isUpdating={!!updatingCartItems[String(selectedProduct.id)]}
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddToCart(selectedProduct)}
                          className="w-full rounded-xl bg-[#F7D61D] px-4 py-3 text-sm font-bold text-gray-900 transition hover:bg-[#edce16] active:scale-[0.99]"
                        >
                          Add to cart
                        </button>
                      )}
                    </div>
                  </div>
                </section>
              </div>,
              document.body
            )}


          {/* ================= TOAST (portal: BottomNav ke upar) ================= */}
          {toast &&
            createPortal(
              <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[10000] flex justify-center px-4">
                <div
                  key={toast.key}
                  className="toast-in pointer-events-auto flex max-w-full items-center gap-2 rounded-full bg-[#27313f] py-2 pl-4 pr-3 text-[12px] font-semibold text-[#eaf1ff] shadow-lg"
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${toast.type === "error" ? "text-[#ff8a80]" : "text-[#F7D61D]"
                      }`}
                  >
                    {toast.type === "error" ? "error" : "check_circle"}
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

          {/* ================= LOCATION BOTTOM SHEET ================= */}
          {/* Portal use kiya hai taaki sheet BottomNav ke upar aaye (z-index/stacking issue na ho) */}
          {showSheet && createPortal(
            <div
              className="fixed inset-0 z-[9999] bg-black/40 flex items-end fade-in"
              onClick={closeSheet}
            >
              <div
                className="w-full max-h-[85dvh] overflow-y-auto no-scrollbar bg-white rounded-t-2xl p-5 sheet-up"
                style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Sheet header */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    {sheetView === "add" && (
                      <button
                        type="button"
                        onClick={() => {
                          setSheetView("list");
                          setFormError("");
                        }}
                        aria-label="Back"
                        className="text-gray-700"
                      >
                        <span className="material-symbols-outlined text-[22px]">arrow_back</span>
                      </button>
                    )}
                    <h3 className="text-[15px] font-bold text-gray-900">
                      {sheetView === "add" ? "Add New Address" : "Select Delivery Location"}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="text-gray-400 hover:text-gray-700"
                  >
                    <span className="material-symbols-outlined text-[22px]">close</span>
                  </button>
                </div>

                {/* ---------- LIST VIEW ---------- */}
                {sheetView === "list" && (
                  <>
                    {/* Use current location */}
                    <button
                      type="button"
                      onClick={useCurrentLocation}
                      disabled={locating}
                      className="w-full flex items-center gap-3 border border-[#F7D61D] bg-[#F7D61D]/10 rounded-xl px-3.5 py-3 active:scale-[0.99] transition disabled:opacity-60"
                    >
                      <span className={`material-symbols-outlined text-[22px] text-black ${locating ? "animate-spin" : ""}`}>
                        {locating ? "progress_activity" : "my_location"}
                      </span>
                      <span className="text-left flex-1">
                        <span className="block text-[13px] font-bold text-gray-900">
                          {locating ? "Locating you..." : "Use my current location"}
                        </span>
                        <span className="block text-[10px] text-gray-500">
                          Use GPS to find your address automatically.
                        </span>
                      </span>
                    </button>
                    {locError && (
                      <p role="alert" className="text-[11px] text-red-500 mt-2">
                        {locError}
                      </p>
                    )}

                    {/* Add new address */}
                    <button
                      type="button"
                      onClick={() => setSheetView("add")}
                      className="w-full flex items-center gap-3 px-1 py-3 mt-1 text-left"
                    >
                      <span className="material-symbols-outlined text-[22px] text-[#B8860B]">add_location_alt</span>
                      <span className="text-[13px] font-bold text-gray-900">Add new address</span>
                    </button>

                    {/* Saved addresses */}
                    <p className="text-[10px] font-semibold tracking-wider uppercase text-gray-400 mt-2 mb-1">
                      Saved addresses
                    </p>
                    {addresses.length === 0 && (
                      <p className="text-[12px] text-gray-400 py-3">
                        No saved addresses. Add a new one.
                      </p>
                    )}
                    <div className="divide-y divide-gray-100">
                      {addresses.map((addr, i) => {
                        const active = selectedAddress?.id === addr.id; // ID se match
                        return (
                          <div
                            key={addr.id} // ✅ ID as key
                            onClick={() => selectAddress(addr.id)} // ✅ ID pass
                            role="radio"
                            aria-checked={active}
                            className="list-in flex items-start gap-3 py-3 cursor-pointer transition-colors hover:bg-gray-50 active:bg-gray-100"
                            style={{ animationDelay: `${i * 60}ms` }}
                          >
                            <span
                              className={`material-symbols-outlined text-[22px] mt-0.5 ${active ? "text-[#B8860B]" : "text-gray-400"
                                }`}
                            >
                              {LABEL_ICONS[addr.label] || "location_on"} {/* ✅ Label Icon */}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-[13px] font-semibold text-gray-900">{addr.label}</p>
                              <p className="text-[11px] text-gray-500 leading-snug mt-0.5 line-clamp-2">
                                {addr.line}
                                {addr.pincode ? ` - ${addr.pincode}` : ""}
                              </p>
                            </div>
                            {active && (
                              <span className="material-symbols-outlined text-[20px] text-[#259535]">
                                check_circle
                              </span>
                            )}
                            <button
                              type="button"
                              aria-label={`Delete ${addr.label} address`}
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteAddress(addr.id); // ✅ ID se delete
                              }}
                              className="text-gray-300 hover:text-red-500"
                            >
                              <span className="material-symbols-outlined text-[20px]">delete</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                {/* ---------- ADD VIEW ---------- */}
                {sheetView === "add" && (
                  <fieldset className="m-0 min-w-0 space-y-3 border-0 p-0">
                    {/* Label chips */}
                    <div className="flex gap-2">
                      {["Home", "Work", "Other"].map((l) => (
                        <button
                          key={l}
                          type="button"
                          onClick={() => setNewLabel(l)}
                          className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-[12px] font-semibold border transition disabled:opacity-60 ${newLabel === l
                            ? "bg-[#F7D61D] border-[#F7D61D] text-black"
                            : "bg-white border-gray-200 text-gray-500"
                            }`}
                        >
                          <span className="material-symbols-outlined text-[16px]">{LABEL_ICONS[l]}</span>
                          {l}
                        </button>
                      ))}
                    </div>

                    <AddressField label="House / Flat no." required error={fieldErrors.house}>
                      <input
                        key="house-input"
                        type="text"
                        value={form.house}
                        onChange={(e) => updateField("house", e.target.value)}
                        placeholder="e.g. D-96, Flat 402"
                        autoComplete="address-line1"
                        className={`${inputCls} ${fieldErrors.house ? "!border-red-400" : ""}`}
                      />
                    </AddressField>

                    <AddressField label="Apartment / Society">
                      <input
                        key="Apartment-input"
                        type="text"
                        value={form.apartment}
                        onChange={(e) => updateField("apartment", e.target.value)}
                        placeholder="e.g. Shree Residency"
                        autoComplete="address-line2"
                        className={inputCls}
                      />
                    </AddressField>

                    <AddressField label="Area / Street" required error={fieldErrors.area}>
                      <input
                        key="area-input"
                        type="text"
                        value={form.area}
                        onChange={(e) => updateField("area", e.target.value)}
                        placeholder="e.g. Kamla Nagar"
                        autoComplete="address-level3"
                        className={`${inputCls} ${fieldErrors.area ? "!border-red-400" : ""}`}
                      />
                    </AddressField>

                    <AddressField label="Landmark">
                      <input
                        key="landmark-input"
                        type="text"
                        value={form.landmark}
                        onChange={(e) => updateField("landmark", e.target.value)}
                        placeholder="e.g. Near North Campus"
                        className={inputCls}
                      />
                    </AddressField>

                    <div className="grid grid-cols-2 gap-3">
                      <AddressField label="City" required error={fieldErrors.city}>
                        <input
                          key="city-input"
                          type="text"
                          value={form.city}
                          onChange={(e) => updateField("city", e.target.value)}
                          placeholder="e.g. New Delhi"
                          autoComplete="address-level2"
                          className={`${inputCls} ${fieldErrors.city ? "!border-red-400" : ""}`}
                        />
                      </AddressField>
                      <AddressField label="Pincode" required error={fieldErrors.pincode}>
                        <input
                          key="pincode-input"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={form.pincode}
                          onChange={(e) => updateField("pincode", e.target.value)}
                          placeholder="110007"
                          autoComplete="postal-code"
                          className={`${inputCls} ${fieldErrors.pincode ? "!border-red-400" : ""}`}
                        />
                      </AddressField>
                    </div>

                    {formError && (
                      <p role="alert" className="text-[11px] text-red-500">
                        {formError}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={saveNewAddress}
                      disabled={saving}
                      aria-busy={saving}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F7D61D] py-3.5 text-[13px] font-bold tracking-wider text-black transition active:scale-[0.99] disabled:opacity-70"
                    >
                      {saving ? (
                        <>
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-black/20 border-t-black" />
                          SAVING ADDRESS...
                        </>
                      ) : (
                        <>SAVE &amp; USE THIS ADDRESS</>
                      )}
                    </button>
                  </fieldset>
                )}
              </div>
            </div>,
            document.body
          )}
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default GroceryApp;