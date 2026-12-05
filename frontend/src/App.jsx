import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { Routes, Route, Link, NavLink, useLocation, useNavigate, useParams } from "react-router-dom";
import { Search, Plus, Heart, ArrowUpRight, MapPin, CalendarDays, ShieldCheck, Sparkles, Menu, X, PackageSearch, LogOut, UserRound, CheckCircle2, Upload, FolderOpen, ImagePlus, Phone, Mail, Copy, Check, Pencil, RotateCcw } from "lucide-react";
import { GoogleLogin } from "@react-oauth/google";
import { request } from "./api";

const AuthContext = createContext(null);
const useAuth = () => useContext(AuthContext);
const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?w=900";
const SAFE_SVG_PLACEHOLDER = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='400' viewBox='0 0 600 400'%3E%3Crect width='600' height='400' fill='%23e9eee5'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%23707a70' font-family='sans-serif' font-size='20'%3EFindly item%3C/text%3E%3C/svg%3E";
const CATEGORIES = ["Electronics", "Accessories", "ID & cards", "Books & notes", "Clothing", "Keys", "Other"];
const demoItems = [
  { _id: "d1", title: "Navy blue water bottle", type: "found", category: "Accessories", location: "Central Library", date: "2026-11-29", description: "A navy insulated bottle left near the reading tables.", imageUrl: "https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=900", owner: { name: "Aarav" }, contact: "aarav@campus.edu" },
  { _id: "d2", title: "Wireless earbuds case", type: "lost", category: "Electronics", location: "Computer Lab 2", date: "2026-11-28", description: "White charging case, small scratch on the lid.", imageUrl: "https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?w=900", owner: { name: "Mira" }, contact: "9876543210" },
  { _id: "d3", title: "Green notebook", type: "found", category: "Books & notes", location: "Cafeteria", date: "2026-11-27", description: "A green ruled notebook with handwritten class notes.", imageUrl: "https://images.unsplash.com/photo-1531346878377-a5be20888e57?w=900", owner: { name: "Kabir" }, contact: "kabir@campus.edu" },
  { _id: "d4", title: "Black access card holder", type: "lost", category: "ID & cards", location: "Main Auditorium", date: "2026-11-26", description: "Black card sleeve with a small blue key ring.", imageUrl: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=900", owner: { name: "Isha" }, contact: "9811223344" }
];

function filterDemoItems(type, query) {
  const needle = query.trim().toLowerCase();
  return demoItems.filter(
    (item) =>
      (type === "all" || item.type === type) &&
      (!needle || `${item.title} ${item.location} ${item.description} ${item.category}`.toLowerCase().includes(needle))
  );
}

const RESOLVED_STATUSES = new Set(["handed", "received", "returned"]);

function getStatusLabel(item) {
  if (item.status === "handed") return "Handed";
  if (item.status === "received") return "Received";
  if (item.status === "returned") return "Returned";
  return item.type === "lost" ? "Lost item" : "Found item";
}

function getStatusClass(item) {
  return RESOLVED_STATUSES.has(item.status) ? item.status : item.type;
}

function getOwnerId(item) {
  return typeof item?.owner === "object" ? item.owner?._id || item.owner?.id : item?.owner;
}

function isItemOwner(item, user) {
  if (!user || !item || String(item._id).startsWith("d")) return false;
  const userId = user.id || user._id;
  const ownerId = getOwnerId(item);
  return (Boolean(ownerId && userId) && String(ownerId) === String(userId)) || user.role === "admin";
}

function getHandoverAction(item) {
  if (RESOLVED_STATUSES.has(item.status)) {
    return { nextStatus: "open", label: "Move to active", isReopen: true };
  }
  return item.type === "found"
    ? { nextStatus: "handed", label: "Mark as handed", isReopen: false }
    : { nextStatus: "received", label: "Mark as received", isReopen: false };
}

function App() {
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem("findly_user")); } catch { return null; } });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [itemsVersion, setItemsVersion] = useState(0);
  const logout = () => { localStorage.removeItem("findly_token"); localStorage.removeItem("findly_user"); setUser(null); };
  const refreshItems = () => setItemsVersion(v => v + 1);
  const updateItemStatus = async (item, nextStatus) => {
    const updated = await request(`/items/${item._id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: nextStatus })
    });
    setSelectedItem(prev => (prev && prev._id === updated._id ? updated : prev));
    refreshItems();
    return updated;
  };
  return <AuthContext.Provider value={{ user, setUser, logout, openItem: setSelectedItem, itemsVersion, refreshItems, updateItemStatus }}>
    <div className="app-shell">
      <header className="topbar"><Link to="/" className="brand"><span className="brand-mark"><PackageSearch size={21} /></span><span>findly<span className="brand-dot">.</span></span></Link>
        <button type="button" className="mobile-menu" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Toggle navigation">{mobileOpen ? <X /> : <Menu />}</button>
        <nav className={mobileOpen ? "nav-links open" : "nav-links"} onClick={() => setMobileOpen(false)}>
          <NavLink to="/" end>Home</NavLink><NavLink to="/browse">Explore items</NavLink><NavLink to="/report">Report an item</NavLink>
          {user && <NavLink to="/activity">My activity</NavLink>}<NavLink to="/reunited">Handed &amp; Received</NavLink>
          {user ? <button type="button" className="nav-user" onClick={logout}><LogOut size={15} /> Sign out</button> : <Link to="/login" className="nav-login">Sign in <ArrowUpRight size={15} /></Link>}
        </nav>
      </header>
      <main><Routes><Route path="/" element={<Home />} /><Route path="/browse" element={<Browse />} /><Route path="/reunited" element={<Reunited />} /><Route path="/report" element={<Report />} /><Route path="/edit/:id" element={<Report />} /><Route path="/login" element={<Login />} /><Route path="/activity" element={<Activity />} /><Route path="*" element={<Home />} /></Routes></main>
      <footer><Link to="/" className="brand"><span className="brand-mark"><PackageSearch size={18} /></span><span>findly<span className="brand-dot">.</span></span></Link><span>Made for the things that matter.</span><span>© 2026 Findly</span></footer>
      {selectedItem && <ItemDetailsModal item={selectedItem} onClose={() => setSelectedItem(null)} />}
    </div>
  </AuthContext.Provider>;
}

function Home() {
  const { itemsVersion } = useAuth();
  const [items, setItems] = useState(demoItems);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await request("/items");
        if (!active) return;
        if (data.length > 0) {
          setItems(data);
          return;
        }
        const resolved = await request("/items?status=resolved");
        if (!active) return;
        setItems(resolved.length > 0 ? [] : demoItems);
      } catch {
        // Keep fallback demo items when backend is unavailable
      }
    })();
    return () => { active = false; };
  }, [itemsVersion]);
  return <><section className="hero wrap">
    <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot" /> A little help goes a long way</div>
      <h1>Lost something?<br /><em>Let’s bring it</em> home.</h1>
      <p className="hero-text">A kinder, simpler way to reunite people with the things they thought were gone. Search what’s been found or let your community know what you’re missing.</p>
      <div className="hero-actions"><Link className="btn btn-dark" to="/browse">Explore items <ArrowUpRight size={17} /></Link><Link className="btn btn-light" to="/report"><Plus size={17} /> Post a report</Link></div>
      <div className="trust-line"><span className="avatar-stack"><b>J</b><b>M</b><b>A</b></span><span><strong>Community-powered</strong><br />Small acts. Happy reunions.</span></div>
    </div>
    <div className="hero-art"><div className="art-glow" /><div className="art-note note-top"><span className="note-icon"><Heart size={16} /></span><span><b>Found with care</b><small>Good people, good things</small></span></div>
      <div className="hero-photo"><img src="https://images.unsplash.com/photo-1513519245088-0e12902e5a38?w=1000" alt="A calm, sunlit desk with everyday belongings" /><div className="photo-label"><span>01 / COMMUNITY</span><b>Every item has a way back.</b></div></div>
      <div className="art-note note-bottom"><span className="check-icon"><CheckCircle2 size={18} /></span><span><b>One less worry</b><small>One more happy ending</small></span></div>
    </div>
  </section>
    <section className="stats-band"><div className="wrap stats"><div><b>01</b><span>Post what you lost</span></div><div><b>02</b><span>Spot a possible match</span></div><div><b>03</b><span>Make the reunion</span></div><div className="stats-note">A thoughtful community<br />makes all the difference.</div></div></section>
    <section className="wrap section"><div className="section-heading"><div><div className="eyebrow">THE COMMUNITY BOARD</div><h2>Recently spotted</h2></div><Link to="/browse" className="text-link">See all items <ArrowUpRight size={16} /></Link></div>
      <div className="item-grid">{items.slice(0, 3).map(item => <ItemCard key={item._id} item={item} />)}</div>
    </section>
    <section className="wrap kindness"><div className="kindness-icon"><Sparkles size={23} /></div><div><div className="eyebrow">A SMALL NOTE</div><h2>It’s not just an item.<br /><em>It’s someone’s day.</em></h2></div><p>When you find something, take a moment to post it. That one small act could make someone’s whole week.</p><Link to="/report" className="btn btn-dark">Help someone today <ArrowUpRight size={16} /></Link></section></>;
}

function handleCardImageError(e) {
  const img = e.currentTarget;
  if (!img.dataset.fallbackStep) {
    img.dataset.fallbackStep = "1";
    img.src = FALLBACK_IMAGE;
  } else if (img.dataset.fallbackStep === "1") {
    img.dataset.fallbackStep = "2";
    img.src = SAFE_SVG_PLACEHOLDER;
  }
}

function ItemCard({ item, onStatusChange }) {
  const { openItem, user, logout, updateItemStatus } = useAuth();
  const navigate = useNavigate();
  const [busyStatus, setBusyStatus] = useState(false);
  const [actionError, setActionError] = useState("");
  const canManage = isItemOwner(item, user);
  const action = getHandoverAction(item);

  const handleToggleStatus = async (e) => {
    e.stopPropagation();
    setBusyStatus(true);
    setActionError("");
    try {
      if (onStatusChange) {
        await onStatusChange(item, action.nextStatus);
      } else {
        await updateItemStatus(item, action.nextStatus);
      }
    } catch (err) {
      if (err.status === 401) logout();
      setActionError(err.message || "Could not update status.");
    } finally {
      setBusyStatus(false);
    }
  };

  return <article className="item-card"><button type="button" className="item-image item-image-btn" onClick={() => openItem(item)} aria-label={`View uploader contact details for ${item.title}`}><img src={item.imageUrl || FALLBACK_IMAGE} alt={item.title} onError={handleCardImageError} /><span className={`status-pill ${getStatusClass(item)}`}>{getStatusLabel(item)}</span><span className="image-hint">View contact</span></button><div className="item-info"><div className="item-category">{item.category}</div><h3>{item.title}</h3><p className="item-description">{item.description}</p><div className="item-meta"><span><MapPin size={14} />{item.location}</span><span><CalendarDays size={14} />{new Date(item.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span></div>{canManage && <div className="item-actions"><button type="button" className="item-action-btn" onClick={(e) => { e.stopPropagation(); navigate(`/edit/${item._id}`, { state: { item } }); }}><Pencil size={13} /> Edit</button><button type="button" className={action.isReopen ? "item-action-btn" : "item-action-btn primary"} disabled={busyStatus} onClick={handleToggleStatus}>{action.isReopen ? <RotateCcw size={13} /> : <CheckCircle2 size={13} />} {busyStatus ? "Saving…" : action.label}</button></div>}{actionError && <div className="form-message">{actionError}</div>}</div></article>;
}

function ItemDetailsModal({ item, onClose }) {
  const { user, logout, updateItemStatus } = useAuth();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState("");

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const ownerName =
    (typeof item.owner === "object" && item.owner?.name) ||
    user?.name ||
    "Community member";
  const contact = (item.contact || "").trim();
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
  const digitsOnly = contact.replace(/\D/g, "");
  const isPhone = !isEmail && digitsOnly.length > 0 && !/[a-zA-Z]/.test(contact);
  const canManage = isItemOwner(item, user);
  const action = getHandoverAction(item);

  const copyContact = async () => {
    if (!contact) return;
    try {
      await navigator.clipboard.writeText(contact);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleStatusChange = async () => {
    setStatusBusy(true);
    setStatusError("");
    try {
      await updateItemStatus(item, action.nextStatus);
      onClose();
    } catch (err) {
      if (err.status === 401) logout();
      setStatusError(err.message || "Could not update status.");
    } finally {
      setStatusBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="item-modal-title" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close details">
          <X size={18} />
        </button>
        <div className="modal-media">
          <img src={item.imageUrl || FALLBACK_IMAGE} alt={item.title} onError={handleCardImageError} />
          <span className={`status-pill ${getStatusClass(item)}`}>{getStatusLabel(item)}</span>
        </div>
        <div className="modal-body">
          <div className="item-category">{item.category}</div>
          <h2 id="item-modal-title">{item.title}</h2>
          <p className="modal-description">{item.description}</p>
          <div className="modal-meta">
            <span><MapPin size={14} /> {item.location}</span>
            <span><CalendarDays size={14} /> {new Date(item.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
          </div>
          <div className="contact-box">
            <div className="contact-box-head">Uploader contact details</div>
            <div className="contact-row">
              <span className="contact-label"><UserRound size={14} /> Posted by</span>
              <b>{ownerName}</b>
            </div>
            <div className="contact-row">
              <span className="contact-label">{isEmail ? <Mail size={14} /> : <Phone size={14} />} Contact</span>
              <div className="contact-value-wrap">
                {contact ? (
                  isEmail ? (
                    <a className="contact-link" href={`mailto:${contact}`}>{contact}</a>
                  ) : isPhone ? (
                    <a className="contact-link" href={`tel:${digitsOnly}`}>{contact}</a>
                  ) : (
                    <b>{contact}</b>
                  )
                ) : (
                  <span className="contact-missing">Not provided</span>
                )}
                {contact && (
                  <button type="button" className="copy-btn" onClick={copyContact}>
                    {copied ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
                  </button>
                )}
              </div>
            </div>
          </div>
          {canManage && (
            <div className="modal-owner-actions">
              <button type="button" className="item-action-btn" onClick={() => { onClose(); navigate(`/edit/${item._id}`, { state: { item } }); }}>
                <Pencil size={14} /> Edit item
              </button>
              <button type="button" className={action.isReopen ? "item-action-btn" : "item-action-btn primary"} disabled={statusBusy} onClick={handleStatusChange}>
                {action.isReopen ? <RotateCcw size={14} /> : <CheckCircle2 size={14} />} {statusBusy ? "Saving…" : action.label}
              </button>
            </div>
          )}
          {statusError && <div className="form-message">{statusError}</div>}
        </div>
      </div>
    </div>
  );
}

function Browse() {
  const { itemsVersion } = useAuth();
  const [items, setItems] = useState(demoItems);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [loading, setLoading] = useState(false);
  const hasDbItemsRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (type !== "all") params.set("type", type);
    if (query.trim()) params.set("q", query.trim());
    const qs = params.toString();

    const loadItems = async () => {
      try {
        const data = await request(qs ? `/items?${qs}` : "/items");
        if (!active) return;
        if (data.length > 0) {
          hasDbItemsRef.current = true;
          setItems(data);
          return;
        }
        if (type === "all" && !query.trim()) {
          const resolved = await request("/items?status=resolved");
          if (!active) return;
          const dbHasAny = resolved.length > 0;
          hasDbItemsRef.current = dbHasAny;
          setItems(dbHasAny ? [] : demoItems);
          return;
        }
        if (hasDbItemsRef.current === false) {
          setItems(filterDemoItems(type, query));
          return;
        }
        if (hasDbItemsRef.current === null || itemsVersion > 0) {
          const [openItems, resolvedItems] = await Promise.all([
            request("/items"),
            request("/items?status=resolved")
          ]);
          if (!active) return;
          const dbHasItems = openItems.length > 0 || resolvedItems.length > 0;
          hasDbItemsRef.current = dbHasItems;
          setItems(dbHasItems ? [] : filterDemoItems(type, query));
          return;
        }
        setItems([]);
      } catch {
        if (!active) return;
        setItems(filterDemoItems(type, query));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadItems();
    return () => { active = false; };
  }, [query, type, itemsVersion]);

  return <section className="wrap page-section"><div className="page-intro"><div className="eyebrow">THE COMMUNITY BOARD</div><h1>Look what’s <em>out there.</em></h1><p>Browse recent reports from your community. Your missing thing might be closer than you think.</p></div>
    <div className="browse-tools"><div className="search-box"><Search size={18} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Try “blue bottle” or “library”…" /></div><div className="filter-tabs">{["all", "lost", "found"].map(t => <button type="button" key={t} className={type === t ? "active" : ""} onClick={() => setType(t)}>{t === "all" ? "Everything" : t === "lost" ? "Lost" : "Found"}</button>)}</div></div>
    <div className="results-line"><span>{loading ? "Finding items…" : `${items.length} ${items.length === 1 ? "item" : "items"} to explore`}</span><span>Newest reports first</span></div>
    {items.length ? <div className="item-grid">{items.map(item => <ItemCard key={item._id} item={item} />)}</div> : <div className="empty-state"><PackageSearch size={34} /><h3>No matches just yet</h3><p>Try a different search, or post a report so the community can help.</p><Link className="btn btn-dark" to="/report">Post a report <Plus size={16} /></Link></div>}
  </section>;
}

function Reunited() {
  const { itemsVersion } = useAuth();
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("resolved");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    params.set("status", statusFilter);
    if (query.trim()) params.set("q", query.trim());

    request(`/items?${params.toString()}`)
      .then(data => { if (active) setItems(data); })
      .catch(() => { if (active) setItems([]); })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [query, statusFilter, itemsVersion]);

  return <section className="wrap page-section"><div className="page-intro"><div className="eyebrow">REUNITED &amp; RESOLVED</div><h1>Handed &amp; <em>received.</em></h1><p>Items that were handed over by finders or received back by their owners. Click any photo to view contact details.</p></div>
    <div className="browse-tools"><div className="search-box"><Search size={18} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search handed or received items…" /></div><div className="filter-tabs">{[["resolved", "All"], ["handed", "Handed"], ["received", "Received"]].map(([key, label]) => <button type="button" key={key} className={statusFilter === key ? "active" : ""} onClick={() => setStatusFilter(key)}>{label}</button>)}</div></div>
    <div className="results-line"><span>{loading ? "Loading items…" : `${items.length} ${items.length === 1 ? "item" : "items"} reunited`}</span><span>Moved from Lost &amp; Found</span></div>
    {items.length ? <div className="item-grid">{items.map(item => <ItemCard key={item._id} item={item} />)}</div> : <div className="empty-state"><CheckCircle2 size={34} /><h3>No handed or received items yet</h3><p>When an uploader marks an item as handed or received, it moves here from the Lost &amp; Found board.</p><Link className="btn btn-dark" to="/browse">Back to Lost &amp; Found <ArrowUpRight size={16} /></Link></div>}
  </section>;
}

const ALLOWED_IMAGE_MIME = new Set(["image/png", "image/jpeg"]);
const isValidPngOrJpg = (file) =>
  Boolean(file) && (ALLOWED_IMAGE_MIME.has(file.type) || /\.(png|jpe?g)$/i.test(file.name));

const formatFileSize = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}

async function prepareImageDataUrl(file) {
  const dataUrl = await readFileAsDataUrl(file);
  if (file.size <= 900 * 1024) return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1400;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) { resolve(dataUrl); return; }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const isPng = file.type === "image/png" || /\.png$/i.test(file.name);
      resolve(canvas.toDataURL(isPng && file.size < 2.5 * 1024 * 1024 ? "image/png" : "image/jpeg", 0.86));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

const capPhoneDigits = (value, maxDigits = 10) => {
  let count = 0;
  let out = "";
  for (const ch of value) {
    if (/\d/.test(ch)) {
      if (count >= maxDigits) continue;
      count += 1;
    }
    out += ch;
  }
  return out;
};

function Report() {
  const { user, logout, refreshItems } = useAuth(), navigate = useNavigate(), location = useLocation();
  const { id: editId } = useParams();
  const isEditMode = Boolean(editId);
  const initialItem = location.state?.item;
  const emptyForm = { type: "lost", title: "", category: "Electronics", description: "", location: "", date: new Date().toISOString().slice(0, 10), imageUrl: "", contact: "" };
  const toFormState = (item) => {
    const parsedDate = item.date ? new Date(item.date) : null;
    const safeDate = parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate.toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    return {
      type: item.type || "lost",
      title: item.title || "",
      category: item.category || "Electronics",
      description: item.description || "",
      location: item.location || "",
      date: safeDate,
      imageUrl: item.imageUrl || "",
      contact: item.contact || ""
    };
  };

  const [form, setForm] = useState(() => (isEditMode && initialItem ? toFormState(initialItem) : emptyForm));
  const [message, setMessage] = useState(""), [busy, setBusy] = useState(false), [loadingItem, setLoadingItem] = useState(false);
  const [imageMeta, setImageMeta] = useState(() => (isEditMode && initialItem?.imageUrl ? { key: "existing", name: "Current uploaded photo", size: "" } : null));
  const [folderFiles, setFolderFiles] = useState([]), [imageError, setImageError] = useState(""), [dragging, setDragging] = useState(false);
  const fileInputRef = useRef(null), folderInputRef = useRef(null);

  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.webkitdirectory = true;
      folderInputRef.current.directory = true;
    }
  }, []);

  useEffect(() => {
    if (!isEditMode) {
      setForm(emptyForm);
      setImageMeta(null);
      setFolderFiles([]);
      setMessage("");
      setImageError("");
      return;
    }
    if (initialItem) {
      setForm(toFormState(initialItem));
      setImageMeta(initialItem.imageUrl ? { key: "existing", name: "Current uploaded photo", size: "" } : null);
      return;
    }
    let active = true;
    setLoadingItem(true);
    request(`/items/${editId}`)
      .then(item => {
        if (!active) return;
        setForm(toFormState(item));
        setImageMeta(item.imageUrl ? { key: "existing", name: "Current uploaded photo", size: "" } : null);
      })
      .catch(err => { if (active) setMessage(err.message || "Could not load item for editing."); })
      .finally(() => { if (active) setLoadingItem(false); });
    return () => { active = false; };
  }, [editId]);

  const update = e => {
    const { name, value } = e.target;
    if (name === "contact" && !/[a-zA-Z@]/.test(value)) {
      setForm({ ...form, contact: capPhoneDigits(value, 10) });
      return;
    }
    setForm({ ...form, [name]: value });
  };

  async function selectImageFile(file) {
    if (!isValidPngOrJpg(file)) {
      setImageError("Only PNG and JPG images are supported.");
      return;
    }
    setImageError("");
    try {
      const dataUrl = await prepareImageDataUrl(file);
      setForm(prev => ({ ...prev, imageUrl: dataUrl }));
      setImageMeta({ key: file.webkitRelativePath || file.name, name: file.name, size: formatFileSize(file.size) });
    } catch (err) {
      setImageError(err.message || "Could not load image.");
    }
  }

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setFolderFiles([]);
    await selectImageFile(file);
  }

  async function handleFolderChange(e) {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    if (!picked.length) return;
    const valid = picked.filter(isValidPngOrJpg);
    if (!valid.length) {
      setFolderFiles([]);
      setImageError("No PNG or JPG images found in the selected folder.");
      return;
    }
    setFolderFiles(valid.slice(0, 24));
    await selectImageFile(valid[0]);
  }

  async function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer?.files || []);
    if (!files.length) return;
    const valid = files.filter(isValidPngOrJpg);
    if (!valid.length) {
      setImageError("Please drop a PNG or JPG image file.");
      return;
    }
    setFolderFiles(valid.length > 1 ? valid.slice(0, 24) : []);
    await selectImageFile(valid[0]);
  }

  function clearImage() {
    setForm(prev => ({ ...prev, imageUrl: "" }));
    setImageMeta(null);
    setFolderFiles([]);
    setImageError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (folderInputRef.current) folderInputRef.current.value = "";
  }

  async function submit(e) {
    e.preventDefault();
    if (!user) { navigate("/login", { state: { from: location.pathname } }); return; }
    const contactValue = form.contact.trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactValue);
    if (!isEmail && contactValue.replace(/\D/g, "").length > 10) {
      setMessage("Phone number can have at most 10 digits.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const endpoint = isEditMode ? `/items/${editId}` : "/items";
      const method = isEditMode ? "PUT" : "POST";
      await request(endpoint, { method, body: JSON.stringify({ ...form, contact: contactValue }) });
      refreshItems();
      setMessage(isEditMode ? "Your item report has been updated." : "Your report is live. Thank you for helping the community.");
      setTimeout(() => navigate("/activity"), 900);
    } catch (err) {
      if (err.status === 401) logout();
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }
  return <section className="wrap page-section report-layout"><div className="report-aside"><div className="eyebrow">{isEditMode ? "EDIT YOUR REPORT" : "LET’S GET IT BACK"}</div><h1>{isEditMode ? <>Update your<br /><em>item details.</em></> : <>Every little<br /><em>detail helps.</em></>}</h1><p>{isEditMode ? "Fix a typo, update the location, or swap the item photo. Changes take effect immediately." : "Tell us what happened. The more thoughtful your description, the easier it is for someone to recognise the item."}</p><div className="aside-tip"><ShieldCheck size={20} /><div><b>Keep one detail private</b><span>For valuable items, save a unique identifying detail for ownership verification. Don’t publish sensitive personal information.</span></div></div></div>
    <form className="form-card" onSubmit={submit}><div className="form-title"><span>{isEditMode ? "EDIT REPORT" : "01 / YOUR REPORT"}</span><h2>{isEditMode ? "Edit item details" : "Tell us about it"}</h2><p>{loadingItem ? "Loading item…" : "Fields marked * are required."}</p></div>
      <label className="field-label">I want to report a *</label><div className="choice-row"><button type="button" className={form.type === "lost" ? "choice active" : "choice"} onClick={() => setForm({ ...form, type: "lost" })}>I lost something <span>↗</span></button><button type="button" className={form.type === "found" ? "choice active" : "choice"} onClick={() => setForm({ ...form, type: "found" })}>I found something <span>↗</span></button></div>
      <div className="form-grid"><label className="field"><span>Item name *</span><input name="title" required value={form.title} onChange={update} placeholder="e.g. Silver water bottle" /></label><label className="field"><span>Category *</span><select name="category" value={form.category} onChange={update}>{CATEGORIES.map(x => <option key={x} value={x}>{x}</option>)}</select></label>
        <label className="field full"><span>What does it look like? *</span><textarea name="description" required maxLength={1200} value={form.description} onChange={update} placeholder="Colour, brand, special marks… (keep one identifying detail private)" rows={4} /></label>
        <label className="field"><span>Where? *</span><input name="location" required value={form.location} onChange={update} placeholder="e.g. Main library, ground floor" /></label><label className="field"><span>Date *</span><input type="date" name="date" required value={form.date} onChange={update} /></label>
        <div className="field full">
          <span>Item photo <small>(optional · PNG or JPG)</small></span>
          <input ref={fileInputRef} type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" onChange={handleFileChange} hidden />
          <input ref={folderInputRef} type="file" multiple onChange={handleFolderChange} hidden />
          <div className={dragging ? "upload-box dragging" : "upload-box"} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={handleDrop}>
            {form.imageUrl ? (
              <div className="upload-preview">
                <img src={form.imageUrl} alt={imageMeta?.name || "Selected item"} />
                <div className="upload-meta">
                  <b>{imageMeta?.name || "Selected image"}</b>
                  {imageMeta?.size && <small>{imageMeta.size}</small>}
                  <div className="upload-actions">
                    <button type="button" className="upload-btn" onClick={() => fileInputRef.current?.click()}><Upload size={14} /> Change file</button>
                    <button type="button" className="upload-btn" onClick={() => folderInputRef.current?.click()}><FolderOpen size={14} /> Change folder</button>
                    <button type="button" className="upload-remove" onClick={clearImage}><X size={14} /> Remove</button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="upload-empty">
                <span className="upload-icon"><ImagePlus size={20} /></span>
                <div><b>Upload a PNG or JPG image</b><small>Drag &amp; drop a photo here, or choose a file or folder from your device.</small></div>
                <div className="upload-actions">
                  <button type="button" className="upload-btn" onClick={() => fileInputRef.current?.click()}><Upload size={14} /> Choose file</button>
                  <button type="button" className="upload-btn" onClick={() => folderInputRef.current?.click()}><FolderOpen size={14} /> Choose folder</button>
                </div>
              </div>
            )}
          </div>
          {folderFiles.length > 1 && (
            <div className="folder-picks">
              <small>{folderFiles.length} PNG/JPG images found in folder — pick one:</small>
              <div className="folder-list">
                {folderFiles.map((f, idx) => {
                  const fileKey = f.webkitRelativePath || f.name; return (
                    <button type="button" key={`${fileKey}-${idx}`} className={imageMeta?.key === fileKey ? "folder-chip active" : "folder-chip"} onClick={() => selectImageFile(f)}>
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {imageError && <div className="upload-error">{imageError}</div>}
        </div>
        <label className="field full"><span>How can someone reach you? * <small>(email or max 10-digit phone)</small></span><input name="contact" required value={form.contact} onChange={update} placeholder="Email or 10-digit phone number" /></label></div>
      {message && <div className="form-message">{message}</div>}<div className="form-submit-row">{isEditMode && <Link className="btn btn-light" to="/activity">Cancel</Link>}<button className="btn btn-dark submit-btn" disabled={busy || loadingItem}>{busy ? "Saving…" : isEditMode ? "Save changes" : "Publish report"} <ArrowUpRight size={17} /></button></div><p className="privacy-note">By posting, you agree to share these details with the community. Avoid posting home addresses or private ID numbers.</p>
    </form></section>;
}

function Login() {
  const { user, setUser } = useAuth(), navigate = useNavigate(), location = useLocation();
  const [mode, setMode] = useState("login");
  const [fields, setFields] = useState({ name: "", email: "", password: "", code: "", newPassword: "", confirmPassword: "" });
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [devCode, setDevCode] = useState(""), [busy, setBusy] = useState(false);

  if (user) return <section className="wrap page-section narrow"><div className="success-panel"><CheckCircle2 size={36} /><h1>You’re all set, {user.name.split(" ")[0]}.</h1><p>You’re signed in and ready to help reunite lost things.</p><Link className="btn btn-dark" to="/activity">View my activity</Link></div></section>;

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    setNotice("");
    if (nextMode !== "reset") setDevCode("");
  };

  function finishSignIn(data) {
    localStorage.setItem("findly_token", data.token);
    localStorage.setItem("findly_user", JSON.stringify(data.user));
    setUser(data.user);
    navigate(location.state?.from || "/activity");
  }

  async function handleGoogleSuccess(response) {
    setError("");
    if (!response.credential) {
      setError("Google didn't return a sign-in credential. Please try again.");
      return;
    }
    setBusy(true);
    try {
      const data = await request("/auth/google", {
        method: "POST",
        body: JSON.stringify({ credential: response.credential })
      });
      finishSignIn(data);
    } catch (err) {
      setError(err.message || "Could not sign in with Google.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (mode === "forgot") {
      setBusy(true);
      try {
        const data = await request("/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email: fields.email.trim() })
        });
        setDevCode(data.resetCode || "");
        setNotice(data.message || "Reset code generated.");
        setMode("reset");
      } catch (err) {
        setError(err.message);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === "reset") {
      if (fields.newPassword !== fields.confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
      setBusy(true);
      try {
        const data = await request("/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({
            email: fields.email.trim(),
            code: fields.code.trim(),
            newPassword: fields.newPassword
          })
        });
        setFields(prev => ({ ...prev, password: "", code: "", newPassword: "", confirmPassword: "" }));
        setMode("login");
        setNotice(data.message || "Password updated. You can now sign in.");
      } catch (err) {
        setError(err.message);
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      const payload = { name: fields.name.trim(), email: fields.email.trim(), password: fields.password };
      const data = await request(`/auth/${mode}`, { method: "POST", body: JSON.stringify(payload) });
      finishSignIn(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const titles = {
    login: { heading: "Welcome back.", description: "Sign in with your Findly account.", button: "Sign in" },
    register: { heading: "Come on in.", description: "Create an account to post and track reports.", button: "Create account" },
    forgot: { heading: "Reset password.", description: "Enter your email to get a 6-digit reset code.", button: "Send reset code" },
    reset: { heading: "New password.", description: "Enter your reset code and choose a new password.", button: "Update password" }
  };

  return <section className="wrap page-section auth-layout"><div className="auth-story"><div className="eyebrow">GOOD TO HAVE YOU HERE</div><h1>Good things<br /><em>find their way.</em></h1><p>Join a community that looks out for one another. A quick report could be the start of a happy reunion.</p><div className="auth-quote">“The smallest kindness is never wasted.”<span>— A Findly reminder</span></div></div>
    <form className="form-card auth-card" onSubmit={submit}>
      <div className="form-title"><span>YOUR FINDLY ACCOUNT</span><h2>{titles[mode].heading}</h2><p>{titles[mode].description}</p></div>
      {(mode === "login" || mode === "register") && (
        <>
          {mode === "register" && <label className="field"><span>Your name</span><input required maxLength={60} value={fields.name} onChange={event => setFields({ ...fields, name: event.target.value })} placeholder="Your name" /></label>}
          <label className="field"><span>Email address</span><input type="email" required value={fields.email} onChange={event => setFields({ ...fields, email: event.target.value })} placeholder="you@example.com" /></label>
          <label className="field">
            <span className="field-head-row">
              <span>Password</span>
              {mode === "login" && <button type="button" className="forgot-link" onClick={() => switchMode("forgot")}>Forgot password?</button>}
            </span>
            <input type="password" required minLength={6} value={fields.password} onChange={event => setFields({ ...fields, password: event.target.value })} placeholder="At least 6 characters" />
          </label>
        </>
      )}
      {mode === "reset" && (
        <>
          {devCode && <div className="form-notice">Reset code: <b>{devCode}</b> <small>(valid for 15 minutes)</small></div>}
          <label className="field"><span>6-digit reset code</span><input required inputMode="numeric" maxLength={6} value={fields.code} onChange={event => setFields({ ...fields, code: event.target.value.replace(/\D/g, "") })} placeholder="123456" /></label>
          <label className="field"><span>New password</span><input type="password" required minLength={6} value={fields.newPassword} onChange={event => setFields({ ...fields, newPassword: event.target.value })} placeholder="At least 6 characters" /></label>
          <label className="field"><span>Confirm new password</span><input type="password" required minLength={6} value={fields.confirmPassword} onChange={event => setFields({ ...fields, confirmPassword: event.target.value })} placeholder="Re-enter new password" /></label>
        </>
      )}
      {mode === "forgot" && <label className="field"><span>Email address</span><input type="email" required value={fields.email} onChange={event => setFields({ ...fields, email: event.target.value })} placeholder="you@example.com" /></label>}
      {notice && <div className="form-notice">{notice}</div>}
      {error && <div className="form-message">{error}</div>}
      <button className="btn btn-dark submit-btn" disabled={busy}>{busy ? "Please wait…" : titles[mode].button} <ArrowUpRight size={17} /></button>
      {(mode === "login" || mode === "register") && (
        <>
          <div className="auth-divider"><span>OR</span></div>
          <div className="google-signin">
            {busy ? <p>Please wait…</p> : import.meta.env.VITE_GOOGLE_CLIENT_ID
              ? <GoogleLogin onSuccess={handleGoogleSuccess} onError={() => setError("Google sign-in failed. Please try again.")} />
              : <p className="google-config-message">Google sign-in is not configured.</p>}
          </div>
          <p className="switch-auth">{mode === "login" ? "New to Findly?" : "Already have an account?"} <button type="button" onClick={() => switchMode(mode === "login" ? "register" : "login")}>{mode === "login" ? "Create an account" : "Sign in"}</button></p>
        </>
      )}
      {(mode === "forgot" || mode === "reset") && (
        <p className="switch-auth">
          {mode === "reset" && <><button type="button" onClick={() => switchMode("forgot")}>Send another code</button> · </>}
          <button type="button" onClick={() => switchMode("login")}>Back to sign in</button>
        </p>
      )}
    </form></section>;
}

function Activity() {
  const { user, logout, itemsVersion, updateItemStatus } = useAuth(), navigate = useNavigate(), [items, setItems] = useState([]), [error, setError] = useState("");
  useEffect(() => {
    if (user) {
      request("/items/mine")
        .then(setItems)
        .catch(e => { if (e.status === 401) logout(); setError(e.message); });
    }
  }, [user, itemsVersion]);

  const handleStatusChange = async (item, nextStatus) => {
    setError("");
    try {
      const updated = await updateItemStatus(item, nextStatus);
      setItems(prev => prev.map(x => (x._id === updated._id ? updated : x)));
    } catch (err) {
      setError(err.message || "Could not update status.");
    }
  };

  if (!user) return <section className="wrap page-section narrow"><div className="empty-state"><UserRound size={34} /><h3>Your reports live here</h3><p>Sign in to see the items you’ve reported.</p><button type="button" className="btn btn-dark" onClick={() => navigate("/login")}>Sign in <ArrowUpRight size={16} /></button></div></section>;
  return <section className="wrap page-section"><div className="page-intro"><div className="eyebrow">YOUR LITTLE CORNER</div><h1>Welcome back, <em>{user.name.split(" ")[0]}.</em></h1><p>Edit your uploaded reports or mark them as handed / received once the item is returned.</p></div><div className="results-line"><span>{items.length} reports</span><Link className="text-link" to="/report">Add a report <Plus size={15} /></Link></div>{error && <div className="form-message">{error}</div>}{items.length ? <div className="item-grid">{items.map(i => <ItemCard key={i._id} item={i} onStatusChange={handleStatusChange} />)}</div> : <div className="empty-state"><PackageSearch size={34} /><h3>Your board is waiting</h3><p>You haven’t posted a report yet. Start with a lost or found item.</p><Link className="btn btn-dark" to="/report">Create your first report <Plus size={16} /></Link></div>}</section>;
}
export default App;
