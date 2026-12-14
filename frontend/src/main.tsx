import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { api, ApiError, clearSession, getSession, setSession, type AuthSession, type SessionUser } from "./api";
import { Search, MapPin, Star, ShieldCheck, Heart, ChevronRight, Menu, X, CalendarDays, Globe2, Clock3, ArrowRight } from "lucide-react";
import "./styles/app.css";
import { StudentPortal } from "./components/StudentPortal";
import { InstructorPortal } from "./components/InstructorPortal";
import { BookingRequest } from "./components/BookingRequest";
import { AdminPortal } from "./components/AdminPortal";
import { Messages } from "./components/Messages";
import { HomeSearch, type TopicSuggestion } from "./components/HomeSearch";

type Instructor = { id: string; headline?: string; bio?: string; city?: string; country?: string; hourly_rate?: string | number | null; average_rating?: string | number; total_reviews?: number; verified?: boolean; is_favorited?: boolean; teaching_mode?: string; profile_banner?: string; user?: { full_name?: string; profile_photo?: string | null } };
type InstructorList = { success: boolean; data: Instructor[]; pagination?: { page: number; limit: number; total: number; total_pages: number } };
type MarketplaceFilters = { style_id: string; service_id: string; language_id: string; teaching_mode: string; min_rating: string; max_price: string; verified_only: boolean };
type CatalogOption = { id: number; style_name?: string; service_name?: string; language_name?: string };
type AuthResponse = { success: boolean; token: string; user: Omit<SessionUser, "account_status"> };
type CurrentUserResponse = { success: boolean; user: SessionUser };

function App() {
 const [marketplaceEnabled,setMarketplaceEnabled]=useState(false);
 const [conversationId, setConversationId] = useState("");
 const [messageTarget, setMessageTarget] = useState("");
 useEffect(()=>{
   const controller=new AbortController();
   api<{data:{mode:string}}>("/api/features",{signal:controller.signal}).then(result=>{
     if(!controller.signal.aborted)setMarketplaceEnabled(result.data?.mode==="marketplace");
   }).catch(()=>{});
   return ()=>controller.abort();
 },[]);
 const [menu,setMenu]=useState(false),[view,setView]=useState("home"),[query,setQuery]=useState(""),[city,setCity]=useState(""),[filters,setFilters]=useState<MarketplaceFilters>({style_id:"",service_id:"",language_id:"",teaching_mode:"",min_rating:"",max_price:"",verified_only:false}),[items,setItems]=useState<Instructor[]>([]),[pagination,setPagination]=useState<InstructorList["pagination"]>(),[loading,setLoading]=useState(false),[marketError,setMarketError]=useState(""),[selected,setSelected]=useState<Instructor|null>(null),[session,setCurrentSession]=useState<AuthSession|null>(()=>getSession()),[auth,setAuth]=useState<"login"|"register"|null>(null),[restoring,setRestoring]=useState(Boolean(getSession())),[pendingInstructor,setPendingInstructor]=useState(""),[favoriteError,setFavoriteError]=useState(""),[bookingInstructor,setBookingInstructor]=useState<any>(null);
 useEffect(()=>{const saved=getSession();if(!saved){setRestoring(false);return}api<CurrentUserResponse>("/api/auth/me").then(r=>{const next={token:saved.token,user:r.user};setSession(next);setCurrentSession(next)}).catch(e=>{if(e instanceof ApiError&&e.status===401){clearSession();setCurrentSession(null)} }).finally(()=>setRestoring(false))},[]);
 useEffect(()=>{const reset=()=>setCurrentSession(null);window.addEventListener("yogasphere:unauthorized",reset);return()=>window.removeEventListener("yogasphere:unauthorized",reset)},[]);
 useEffect(()=>{if(!auth&&!selected&&!bookingInstructor)return;const closeOnEscape=(event:KeyboardEvent)=>{if(event.key==="Escape"){setAuth(null);setSelected(null);setBookingInstructor(null);setMessageTarget("")}};window.addEventListener("keydown",closeOnEscape);return()=>window.removeEventListener("keydown",closeOnEscape)},[auth,selected,bookingInstructor]);
 async function search(page=1){setLoading(true);setMarketError("");try{const q=new URLSearchParams({page:String(page),limit:"12"});if(query.trim())q.set("search",query.trim());if(city.trim())q.set("city",city.trim());for(const key of ["style_id","service_id","language_id","teaching_mode","min_rating","max_price"] as const){const value=filters[key];if(value)q.set(key,value)}if(filters.verified_only)q.set("verified_only","true");const r=await api<InstructorList>(`/api/instructors?${q}`);setItems(r.data||[]);setPagination(r.pagination)}catch(e){setItems([]);setPagination(undefined);setMarketError(e instanceof Error?e.message:"Unable to load instructors") }finally{setLoading(false)}}
 useEffect(()=>{if(view==="market")void search()},[view]);
 const go=(v:string)=>{setView(v);setMenu(false);window.scrollTo({top:0,behavior:"smooth"})};
 function searchFromHome(topic?: TopicSuggestion) {
   setFilters(previous => ({
     ...previous,
     style_id: topic?.filter === "style_id" ? String(topic.id) : "",
     service_id: topic?.filter === "service_id" ? String(topic.id) : "",
   }));
   if (topic) setQuery("");
   go("market");
 }
 function openInbox(id = "") {
   setConversationId(id);
   go("messages");
 }
 async function startConversation(scope: "instructors" | "bookings", id: string) {
   setFavoriteError("");
   try {
     const result = await api<{data: {id: string}}>("/api/conversations/" + scope + "/" + id, { method: "POST" });
     setSelected(null);
     openInbox(result.data.id);
   } catch (error) {
     setFavoriteError(error instanceof Error ? error.message : "Could not open the conversation.");
   }
 }
 function messageInstructor(id: string) {
   if (session?.user?.role === "CLIENT") {
     setSelected(null);
     void startConversation("instructors", id);
   } else if (!session) {
     setSelected(null);
     setMessageTarget(id);
     setAuth("login");
   }
 }
 function handleSignedIn(next:AuthSession){
   setSession(next);setCurrentSession(next);setAuth(null);setPendingInstructor("");go("portal");
   if (messageTarget && next.user?.role === "CLIENT") void startConversation("instructors", messageTarget);
   setMessageTarget("");
 }
 function logout(){clearSession();setCurrentSession(null);go("home")}
 function requestBooking(profile:any){setSelected(null);if(!session){setBookingInstructor(profile);setAuth("login");return}if(session.user?.role!=="CLIENT"){setFavoriteError("Booking requests are available to client accounts.");return}setBookingInstructor(profile)}
 async function toggleFavorite(instructor:Instructor){if(!session?.token){setAuth("login");return}if(session.user?.role!=="CLIENT"){setFavoriteError("Only client accounts can save instructors.");return}setFavoriteError("");const next=!instructor.is_favorited;try{await api(`/api/favorites/${instructor.id}`,{method:next?"POST":"DELETE"});setItems(rows=>rows.map(row=>row.id===instructor.id?{...row,is_favorited:next}:row));setSelected(current=>current?.id===instructor.id?{...current,is_favorited:next}:current)}catch(e){setFavoriteError(e instanceof Error?e.message:"Unable to update saved instructor")}}
 return <div className="site">
  <header className="nav"><div className="nav-inner"><button className="logo" onClick={()=>go("home")}>yogasphere<span>°</span></button><nav className={menu?"open":""}><button onClick={()=>go("market")}>Find instructors</button><button onClick={()=>{setMenu(false);document.getElementById("how")?.scrollIntoView({behavior:"smooth"})}}>How it works</button><button onClick={()=>{setMenu(false);document.getElementById("teach")?.scrollIntoView({behavior:"smooth"})}}>Teach with us</button><div className="nav-mobile-actions">{menu&&(session?<><button onClick={()=>go("portal")}>{session.user?.full_name||"My account"}</button><button onClick={logout}>Log out</button></>:<><button onClick={()=>{setAuth("login");setMenu(false)}}>Log in</button><button className="dark-btn" onClick={()=>{setAuth("register");setMenu(false)}}>Get started</button></> )}</div></nav><div className="nav-actions">{session?<><button className="text-btn" onClick={()=>go("portal")}>{session.user?.full_name||"My account"}</button><button className="dark-btn" onClick={logout}>Log out</button></>:<><button className="text-btn" onClick={()=>setAuth("login")}>Log in</button><button className="dark-btn" onClick={()=>setAuth("register")}>Get started</button></>}</div><button className="menu-btn" onClick={()=>setMenu(!menu)} aria-label={menu?"Close menu":"Open menu"}>{menu?<X/>:<Menu/>}</button></div></header>
  {restoring&&<div className="notice" role="status">Restoring your secure session…</div>}
  {pendingInstructor&&<div className="notice" role="status">Your instructor application for {pendingInstructor} has been received. You can sign in after an administrator approves your account.</div>}
  {view==="home"&&<Home marketplaceEnabled={marketplaceEnabled} query={query} setQuery={setQuery} city={city} setCity={setCity} onSearch={searchFromHome} onTeach={()=>setAuth("register")}/>}
  {favoriteError&&<div className="notice" role="alert">{favoriteError}<button onClick={()=>setFavoriteError("")} aria-label="Dismiss">×</button></div>}
  {view==="market"&&<Marketplace marketplaceEnabled={marketplaceEnabled} items={items} loading={loading} error={marketError} query={query} setQuery={setQuery} city={city} setCity={setCity} filters={filters} setFilters={setFilters} pagination={pagination} search={(page:number)=>void search(page)} onFavorite={toggleFavorite} onOpen={setSelected} onBack={()=>go("home")}/>}
  {view==="portal"&&session?.user?.role==="CLIENT"&&<StudentPortal marketplaceEnabled={marketplaceEnabled} session={session} onBrowse={()=>go("market")} onLogout={logout} onMessages={()=>openInbox()}/>}
  {view==="portal"&&session?.user?.role==="INSTRUCTOR"&&<InstructorPortal marketplaceEnabled={marketplaceEnabled} session={session} onLogout={logout} onMessages={()=>openInbox()} onMessageBooking={id=>void startConversation("bookings", id)}/>}
  {view==="portal"&&session?.user?.role==="ADMIN"&&<AdminPortal marketplaceEnabled={marketplaceEnabled} session={session} onLogout={logout} onMessages={()=>openInbox()}/>}
  {view==="messages"&&session?.user&&<Messages key={session.user.id} user={session.user} initialId={conversationId} onBack={()=>go("portal")}/>}
  {selected&&<Profile instructor={selected} onClose={()=>setSelected(null)} onBook={marketplaceEnabled?requestBooking:undefined} onMessage={(!session || session.user?.role==="CLIENT") ? ()=>messageInstructor(selected.id) : undefined}/>}
  {marketplaceEnabled&&bookingInstructor&&session?.user?.role==="CLIENT"&&<BookingRequest instructor={bookingInstructor} onClose={()=>setBookingInstructor(null)} onCreated={()=>go("portal")}/>}
  <footer><div><button className="logo footer-logo" onClick={()=>go("home")}>yogasphere<span>°</span></button><p>Making yoga more personal, accessible and human.</p></div><div><b>Explore</b><button onClick={()=>go("market")}>Find instructors</button><button>Yoga styles</button></div><div><b>For instructors</b><button onClick={()=>document.getElementById("teach")?.scrollIntoView()}>Join Yogasphere</button><button>Instructor resources</button></div><div><b>Company</b><button>About</button><button>Contact</button></div></footer>
  {auth&&<Auth mode={auth} onClose={()=>{setAuth(null);setMessageTarget("")}} onSuccess={handleSignedIn} onPending={name=>{setPendingInstructor(name);setAuth(null)}} onSwitch={setAuth}/>}
 </div>
}
function Home(p: {
  marketplaceEnabled: boolean;
  query: string;
  city: string;
  setQuery: (value: string) => void;
  setCity: (value: string) => void;
  onSearch: (topic?: TopicSuggestion) => void;
  onTeach: () => void;
}){return <><section className="hero"><div className="hero-copy"><div className="eyebrow"><span/> A calmer way to find your practice</div><h1>Yoga that fits<br/><em>your life.</em></h1><p>{p.marketplaceEnabled?"Discover trusted instructors, explore different styles and book a session that feels right for you.":"Discover yoga instructors and explore their styles, qualifications and services."}</p><HomeSearch query={p.query} city={p.city} setQuery={p.setQuery} setCity={p.setCity} onSearch={p.onSearch}/><div className="trust"><span><ShieldCheck/> Verified instructors</span><span><Star/> Real reviews</span><span><Globe2/> Online & in-person</span></div></div><div className="hero-art"><div className="art-ring ring1"/><div className="art-ring ring2"/><div className="sun">✦</div><div className="art-card"><div className="avatar">ॐ</div><div><b>Find your flow</b><span>One session at a time.</span></div><span className="pill">Practice</span></div><div className="vertical">BREATHE · MOVE · BE</div></div></section>
 <section className="stats"><div><b>Find</b><span>your local practice</span></div><div><b>Explore</b><span>styles and services</span></div><div><b>Connect</b><span>with a real teacher</span></div><div><b>Practice</b><span>at your pace</span></div></section>
 <section id="how" className="section"><div className="section-head"><div><span className="eyebrow">How it works</span><h2>Less searching.<br/><em>More practicing.</em></h2></div><p>{p.marketplaceEnabled?"Everything you need to find a teacher you trust, book with confidence and build a practice that lasts.":"Find a teacher by location, teaching format, language, or yoga style."}</p></div><div className="steps"><Step n="01" title="Discover" text={p.marketplaceEnabled?"Search by style, location, language, price and availability.":"Search by style, location, language and teaching format."}/><Step n="02" title="Connect" text="Explore profiles, qualifications, reviews and teaching approach."/>{p.marketplaceEnabled?<Step n="03" title="Book" text="Choose a time that works and manage your sessions in one place."/>:<Step n="03" title="Save a teacher" text="Sign in to keep the instructors you want to revisit."/>}</div></section>
 <section className="featured"><div className="featured-top"><div><span className="eyebrow">Start exploring</span><h2>Meet your next<br/><em>teacher.</em></h2></div><button className="outline-btn" onClick={()=>p.onSearch()}>Explore instructors <ArrowRight size={17}/></button></div><div className="empty"><p>Search the live instructor directory to see published profiles.</p></div></section>
 <section id="teach" className="teach"><div><span className="eyebrow">For instructors</span><h2>Your knowledge<br/><em>deserves a home.</em></h2><p>{p.marketplaceEnabled?"Create a profile, showcase your qualifications, set your availability and connect with people looking for exactly what you teach.":"Create a profile, submit your qualifications for review and get discovered by people looking for what you teach."}</p><button className="light-btn" onClick={p.onTeach}>Become an instructor <ArrowRight size={17}/></button></div><div className="teach-mark">ॐ</div></section>
 </>}
function Step({n,title,text}:{n:string,title:string,text:string}){return <article className="step"><span>{n}</span><div><h3>{title}</h3><p>{text}</p></div><ChevronRight/></article>}
function Teacher({i,onClick,onFavorite}:{i:Instructor,onClick:()=>void,onFavorite?:(i:Instructor)=>void}){const name=i.user?.full_name||i.headline||"Yoga Instructor";return <article className="teacher" onClick={onClick}><button type="button" className="teacher-open" aria-label={`View instructor profile: ${name}`}><div className="teacher-image">{i.user?.profile_photo?<img src={i.user.profile_photo} alt=""/>:<div className="portrait">ॐ</div>}{i.verified&&<span className="verified"><ShieldCheck size={13}/> Verified</span>}<span className="rating"><Star size={14} fill="currentColor"/>{Number(i.average_rating||0).toFixed(1)} <span>({i.total_reviews||0})</span></span></div><div className="teacher-info"><h3>{name}</h3>{i.headline&&<p>{i.headline}</p>}<p>{[i.city,i.teaching_mode].filter(Boolean).join(" · ")||"Location not listed"}</p><strong>{i.hourly_rate==null?"Contact for rates":`₹${i.hourly_rate}`}<small> / session</small></strong></div></button>{onFavorite&&<button type="button" className={`heart ${i.is_favorited?"is-favorite":""}`} aria-label={i.is_favorited?"Remove from saved instructors":"Save instructor"} aria-pressed={Boolean(i.is_favorited)} onClick={e=>{e.stopPropagation();onFavorite(i)}}><Heart size={17} fill={i.is_favorited?"currentColor":"none"}/></button>}</article>}function Marketplace(p:any){const [styles,setStyles]=useState<CatalogOption[]>([]),[services,setServices]=useState<CatalogOption[]>([]),[languages,setLanguages]=useState<CatalogOption[]>([]),[catalogError,setCatalogError]=useState("");useEffect(()=>{let active=true;Promise.all([api<{data:CatalogOption[]}>("/api/catalog/yoga-styles"),api<{data:CatalogOption[]}>("/api/catalog/services"),api<{data:CatalogOption[]}>("/api/catalog/languages")]).then(([a,b,c])=>{if(active){setStyles(a.data);setServices(b.data);setLanguages(c.data)}}).catch(e=>{if(active)setCatalogError(e instanceof Error?e.message:"Catalog filters are unavailable")});return()=>{active=false}},[]);const patch=(key:keyof MarketplaceFilters,value:string|boolean)=>p.setFilters((old:MarketplaceFilters)=>({...old,[key]:value}));return <section className="market"><div className="market-head"><button className="back" onClick={p.onBack}>← Back</button><span className="eyebrow">{p.marketplaceEnabled?"Marketplace":"Instructor directory"}</span><h1>Find your instructor.</h1><p>Search published instructors and build a practice on your terms.</p></div><form className="filterbar" onSubmit={e=>{e.preventDefault();p.search(1)}}><div className="search-field"><Search/><input value={p.query} onChange={e=>p.setQuery(e.target.value)} placeholder="Style, instructor or keyword" aria-label="Search instructors"/></div><div className="search-field"><MapPin/><input value={p.city} onChange={e=>p.setCity(e.target.value)} placeholder="City" aria-label="Filter by city"/></div><label>Yoga style<select value={p.filters.style_id} onChange={e=>patch("style_id",e.target.value)}><option value="">All styles</option>{styles.map(x=><option key={x.id} value={x.id}>{x.style_name}</option>)}</select></label><label>Service<select value={p.filters.service_id} onChange={e=>patch("service_id",e.target.value)}><option value="">All services</option>{services.map(x=><option key={x.id} value={x.id}>{x.service_name}</option>)}</select></label><label>Language<select value={p.filters.language_id} onChange={e=>patch("language_id",e.target.value)}><option value="">All languages</option>{languages.map(x=><option key={x.id} value={x.id}>{x.language_name}</option>)}</select></label><label>Teaching mode<select value={p.filters.teaching_mode} onChange={e=>patch("teaching_mode",e.target.value)}><option value="">Any mode</option><option value="ONLINE">Online</option><option value="OFFLINE">In person</option><option value="HYBRID">Hybrid</option></select></label><label>Minimum rating<select value={p.filters.min_rating} onChange={e=>patch("min_rating",e.target.value)}><option value="">Any rating</option><option value="4">4+ stars</option><option value="4.5">4.5+ stars</option></select></label><label>Maximum rate<input type="number" min="0" value={p.filters.max_price} onChange={e=>patch("max_price",e.target.value)} placeholder="Any price"/></label><label className="check-filter"><input type="checkbox" checked={p.filters.verified_only} onChange={e=>patch("verified_only",e.target.checked)}/> Verified only</label><button className="search-btn">Search</button></form>{catalogError&&<p className="catalog-note" role="status">Catalog filter options unavailable: {catalogError}</p>}{p.loading?<div className="empty" role="status">Finding instructors…</div>:p.error?<div className="empty" role="alert"><h3>We couldn’t load the marketplace</h3><p>{p.error}</p><button className="outline-btn" onClick={()=>p.search(1)}>Try again</button></div>:<div className="teacher-grid market-grid">{p.items.map((x:Instructor)=><Teacher key={x.id} i={x} onClick={()=>p.onOpen(x)} onFavorite={p.onFavorite}/>)}</div>}{!p.loading&&!p.error&&!p.items.length&&<div className="empty"><h3>No published instructors found</h3><p>Try another location or search term.</p></div>}{p.pagination&&p.pagination.total_pages>1&&<div className="pagination"><button disabled={p.pagination.page<=1||p.loading} onClick={()=>p.search(p.pagination.page-1)}>Previous</button><span>Page {p.pagination.page} of {p.pagination.total_pages} · {p.pagination.total} instructors</span><button disabled={p.pagination.page>=p.pagination.total_pages||p.loading} onClick={()=>p.search(p.pagination.page+1)}>Next</button></div>}</section>}
function Profile({instructor,onClose,onBook,onMessage}:{instructor:Instructor,onClose:()=>void,onBook?:(profile:any)=>void,onMessage?:()=>void}){const [profile,setProfile]=useState<any>(null),[loading,setLoading]=useState(true),[error,setError]=useState("");const load=()=>{setLoading(true);setError("");api<{data:any}>(`/api/instructors/${instructor.id}`).then(r=>setProfile(r.data)).catch(e=>setError(e instanceof Error?e.message:"Unable to load instructor profile")).finally(()=>setLoading(false))};useEffect(()=>{load()},[instructor.id]);const days=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];return <div className="modal-wrap" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div className="modal profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-title"><button className="close" aria-label="Close profile" onClick={onClose}><X/></button>{loading?<div className="empty" role="status">Loading instructor profile…</div>:error?<div className="empty" role="alert"><h2 id="profile-title">Profile unavailable</h2><p>{error}</p><button className="outline-btn" onClick={load}>Try again</button></div>:profile&&<><div className="profile-cover">{profile.profile_banner?<img src={profile.profile_banner} alt=""/>:<div className="portrait big">ॐ</div>}</div><div className="profile-body"><div className="rating"><Star size={14} fill="currentColor"/>{Number(profile.average_rating||0).toFixed(1)} <span>({profile.total_reviews||0} reviews)</span></div><h2 id="profile-title">{profile.user?.full_name||"Yoga Instructor"}</h2><p>{profile.headline||""}</p><p className="location"><MapPin size={15}/>{[profile.city,profile.state,profile.country].filter(Boolean).join(", ")||"Location not listed"}</p><p>{profile.bio||"This instructor has not added a biography yet."}</p><p>{profile.experience_years?`${profile.experience_years} years of experience`:"Experience not listed"}{profile.qualification?` · ${profile.qualification}`:""}</p><div className="profile-meta"><span><Clock3/> {profile.teaching_mode||"Teaching mode not listed"}</span><span><CalendarDays/> {profile.timezone||"Timezone not listed"}</span><span><ShieldCheck/> {profile.verified?"Verified profile":"Verification not listed"}</span></div>{profile.yoga_styles?.length>0&&<section className="detail-section"><h3>Yoga styles</h3><p>{profile.yoga_styles.map((x:any)=>x.style_name).join(" · ")}</p></section>}{profile.services?.length>0&&<section className="detail-section"><h3>Services</h3><p>{profile.services.map((x:any)=>x.service_name).join(" · ")}</p></section>}{profile.languages?.length>0&&<section className="detail-section"><h3>Languages</h3><p>{profile.languages.map((x:any)=>x.language_name).join(" · ")}</p></section>}{profile.certificates?.length>0&&<section className="detail-section"><h3>Approved certifications</h3><ul>{profile.certificates.map((x:any)=><li key={x.id}>{x.certificate_name}{x.issuing_organization?` · ${x.issuing_organization}`:""}</li>)}</ul></section>}{onBook&&profile.availability?.length>0&&<section className="detail-section"><h3>Weekly availability · {profile.timezone||"instructor timezone"}</h3><ul>{profile.availability.filter((x:any)=>x.is_available).map((x:any)=><li key={x.id}>{days[x.day_of_week]} · {x.start_time}–{x.end_time}</li>)}</ul><p>These are recurring windows; exact dates and open slots must be confirmed before a booking.</p></section>}{profile.gallery?.length>0&&<section className="detail-section"><h3>Gallery</h3><div className="gallery-grid">{profile.gallery.map((x:any)=><figure key={x.id}><img src={x.image_url} alt={x.caption||"Instructor gallery"}/>{x.caption&&<figcaption>{x.caption}</figcaption>}</figure>)}</div></section>}{profile.recent_reviews?.length>0&&<section className="detail-section"><h3>Recent reviews</h3>{profile.recent_reviews.map((x:any)=><article key={x.id} className="review-item"><b>{x.reviewer?.full_name||"Client"} · {x.rating}/5</b>{x.review_title&&<strong>{x.review_title}</strong>}<p>{x.review}</p></article>)}</section>}<div className="profile-book"><div><small>Session rate</small><b>{profile.hourly_rate==null?"Contact for rates":`₹${profile.hourly_rate}`} <i>/ session</i></b></div><div className="profile-message-actions">{onMessage&&<button className="outline-btn" onClick={onMessage}>Message instructor</button>}{onBook&&<button className="dark-btn" onClick={()=>onBook(profile)}>Request a session <ArrowRight size={16}/></button>}</div></div></div></>}</div></div>}
function Auth({ mode, onClose, onSuccess, onPending, onSwitch }: {
  mode: "login" | "register";
  onClose: () => void;
  onSuccess: (session: AuthSession) => void;
  onPending: (name: string) => void;
  onSwitch: (mode: "login" | "register") => void;
}) {
  const registering = mode === "register";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState<"CLIENT" | "INSTRUCTOR">("CLIENT");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function switchMode() {
    setPassword("");
    setConfirmation("");
    setShowPassword(false);
    setShowConfirmation(false);
    setError("");
    onSwitch(registering ? "login" : "register");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (registering) {
      if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) ||
          !/[0-9]/.test(password) || !/[\p{P}\p{S}]/u.test(password)) {
        setError("Use 8 or more characters with uppercase and lowercase letters, a number, and a special character.");
        return;
      }
      if (new TextEncoder().encode(password).length > 72) {
        setError("Your password is too long. Use no more than 72 UTF-8 bytes.");
        return;
      }
      if (password !== confirmation) {
        setError("Your passwords don’t match.");
        return;
      }
    }
    setBusy(true);
    try {
      if (registering) {
        await api("/api/auth/register", { method: "POST", body: JSON.stringify({ full_name: name, email, password, role }) });
        if (role === "INSTRUCTOR") {
          onPending(name.trim());
          return;
        }
      }
      const result = await api<AuthResponse>("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      if (!result.token || !result.user) throw new Error("The server returned an incomplete login response.");
      onSuccess({ token: result.token, user: { ...result.user, account_status: "ACTIVE" } });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Unable to authenticate");
    } finally {
      setBusy(false);
    }
  }

  return <div className="modal-wrap" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <form className="modal auth-modal" onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button type="button" className="close" aria-label="Close" onClick={onClose}><X /></button>
      <span className="eyebrow">{registering ? "Start your practice" : "Welcome back"}</span>
      <h2 id="auth-title">{registering ? "Create your account" : "Log in to Yogasphere"}</h2>
      <p>{registering ? "Find yoga for your practice or wellness goals, or join as an instructor." : "Continue where you left off."}</p>
      {registering && <>
        <label>Full name<input value={name} onChange={event => setName(event.target.value)} autoComplete="name" required maxLength={150} /></label>
        <div className="role">
          <button type="button" className={role === "CLIENT" ? "selected" : ""} onClick={() => setRole("CLIENT")}>I’m looking for yoga</button>
          <button type="button" className={role === "INSTRUCTOR" ? "selected" : ""} onClick={() => setRole("INSTRUCTOR")}>I want to teach</button>
        </div>
      </>}
      <label>Email<input name="email" type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required maxLength={255} /></label>
      <PasswordField
        id="auth-password" label="Password" value={password} onChange={setPassword}
        visible={showPassword} onToggle={() => setShowPassword(value => !value)}
        autoComplete={registering ? "new-password" : "current-password"}
        describedBy={registering ? "auth-password-rules" : undefined}
      />
      {registering && <>
        <p className="auth-password-rules" id="auth-password-rules">Use at least 8 characters, including an uppercase letter, a lowercase letter, a number, and a special character such as ! or #.</p>
        <PasswordField
          id="auth-confirm-password" label="Confirm password" value={confirmation} onChange={setConfirmation}
          visible={showConfirmation} onToggle={() => setShowConfirmation(value => !value)}
          autoComplete="new-password"
        />
      </>}
      {error && <div className="error" role="alert">{error}</div>}
      <button className="dark-btn full" disabled={busy}>{busy ? "Please wait…" : registering ? "Create account" : "Log in"}</button>
      <p className="auth-switch">{registering ? "Already have an account? " : "New to Yogasphere? "}
        <button type="button" onClick={switchMode} disabled={busy}>{registering ? "Log in" : "Create an account"}</button>
      </p>
    </form>
  </div>;
}

function PasswordField({ id, label, value, onChange, visible, onToggle, autoComplete, describedBy }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  onToggle: () => void;
  autoComplete: "new-password" | "current-password";
  describedBy?: string;
}) {
  return <div className="auth-password-field">
    <label htmlFor={id}>{label}</label>
    <div className="auth-password-input">
      <input id={id} name={id === "auth-password" ? "password" : "confirm-password"} type={visible ? "text" : "password"}
        value={value} onChange={event => onChange(event.target.value)} autoComplete={autoComplete}
        aria-describedby={describedBy} autoCapitalize="none" spellCheck={false} required />
      <button type="button" aria-controls={id} aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
        onClick={onToggle}>{visible ? "Hide" : "Show"}</button>
    </div>
  </div>;
}

createRoot(document.getElementById("root")!).render(<App/>);
