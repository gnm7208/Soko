import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { ApiError, api, type ApiProfile } from "@/services/api";

import { AdminDashboard } from "./soko/AdminDashboard";
import { AppShell } from "./soko/AppShell";
import { AuthDialog } from "./soko/AuthDialog";
import { Browse } from "./soko/Browse";
import { Chat, type ChatTarget } from "./soko/Chat";
import { Checkout } from "./soko/Checkout";
import { EditProfileDialog } from "./soko/EditProfileDialog";
import { ListingDetail } from "./soko/ListingDetail";
import { Orders } from "./soko/Orders";
import { SellerDashboard } from "./soko/SellerDashboard";
import { ShopProfile } from "./soko/ShopProfile";
import type { Listing, MarketplaceMode, Screen, Shop } from "./soko/data";
import { useMarketplaceData } from "./soko/useMarketplaceData";

export default function App() {
  const [screen, setScreen] = useState<Screen>("browse");
  const [mode, setMode] = useState<MarketplaceMode>("buyer");
  const [listing, setListing] = useState<Listing>();
  const [shop, setShop] = useState<Shop>();
  const [chatTarget, setChatTarget] = useState<ChatTarget>();
  const [searchQuery, setSearchQuery] = useState("");
  const [profile, setProfile] = useState<ApiProfile | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);

  // On the seller and orders screens the search box looks through what is on the page, not the market.
  const market = useMarketplaceData(mode === "buyer" && screen === "browse" ? searchQuery : "", profile?.id);
  const { source, samples, listings, shops } = market;
  const currentListing = listing && (listings.find((item) => item.id === listing.id) ?? listing);
  const currentShop = shop && (shops.find((item) => item.id === shop.id) ?? shop);
  const listingShop = currentListing && shops.find((item) => item.id === currentListing.shopId);
  const hasUnread = market.notifications.some((item) => !item.read);

  const loadProfile = useCallback(() => api.getMe().then(setProfile).catch(() => undefined), []);
  useEffect(() => { void loadProfile(); }, [loadProfile]);

  useEffect(() => {
    if (profile?.role !== "buyer") { setFavoriteIds([]); return; }
    let active = true;
    api.getFavorites({ page: 1, per_page: 100 }).then(({ items }) => { if (active) setFavoriteIds(items.map(({ id }) => id)); }).catch(() => undefined);
    return () => { active = false; };
  }, [profile?.id, profile?.role]);

  const navigate = (nextScreen: Screen) => {
    setScreen(nextScreen);
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const showBuyer = () => { setMode("buyer"); setSearchQuery(""); navigate("browse"); };
  const showSeller = () => { setMode("seller"); setSearchQuery(""); navigate("seller"); };
  const showAdmin = () => { setMode("admin"); setSearchQuery(""); navigate("seller"); };
  const openListing = (next: Listing) => { setListing(next); navigate("listing"); };
  const openShop = (next: Shop) => { setShop(next); setMode("buyer"); navigate("shop"); };
  const openChat = (target?: ChatTarget) => { setChatTarget(target); setMode("buyer"); setSearchQuery(""); navigate("chat"); };
  const chatAbout = (item: Listing) => openChat({ shopId: item.shopId, shopName: shops.find(({ id }) => id === item.shopId)?.name ?? "the seller", listingId: item.id, listingTitle: item.title });
  const requireAuth = () => setAuthOpen(true);

  const markNotificationsRead = async () => {
    await api.markAllNotificationsRead();
    market.refresh();
  };

  const toggleFavorite = async (id: string) => {
    if (!profile) { requireAuth(); return; }
    if (samples) { toast.info("Sample items cannot be saved."); return; }
    const change = (saved: boolean) => setFavoriteIds((ids) => (saved ? [...ids.filter((item) => item !== id), id] : ids.filter((item) => item !== id)));
    const saved = favoriteIds.includes(id);
    change(!saved);
    try {
      change((await api.toggleFavorite(id)).favorited);
    } catch (error) {
      change(saved);
      toast.error(error instanceof ApiError && error.status === 403 ? "Only buyer accounts can save items." : "Couldn’t save that. Please try again.");
    }
  };

  const authenticated = (nextProfile: ApiProfile) => {
    setProfile(nextProfile);
    // Someone who was in the middle of buying or writing stays where they are.
    if (screen !== "browse") return;
    if (nextProfile.role === "retailer") showSeller();
    else if (nextProfile.role === "admin") showAdmin();
  };

  const signedOut = (message: string) => {
    setProfile(null);
    showBuyer();
    toast.success(message);
  };
  const logout = async () => {
    try { await api.logout(); } catch { /* Clear local access even if the API is unavailable. */ }
    signedOut("You’ve been signed out");
  };

  const onNavigate = (nextScreen: Screen) => {
    // A seller's orders are the ones they have to deliver, and those are on the seller's page.
    if (nextScreen === "seller" || (nextScreen === "orders" && profile?.role === "retailer")) showSeller();
    else if (nextScreen === "browse") showBuyer();
    else if (nextScreen === "chat") openChat();
    else { setMode("buyer"); setSearchQuery(""); navigate(nextScreen); }
  };

  const content = mode === "admin" ? (
    <AdminDashboard />
  ) : mode === "seller" ? (
    <SellerDashboard searchQuery={searchQuery} profile={profile} categories={samples ? [] : market.categories} orders={market.orders} online={source === "live"} onRequireAuth={requireAuth} onBecameSeller={() => void loadProfile()} onChanged={market.refresh} />
  ) : (
    <>
      {screen === "browse" && <Browse source={source} listings={listings} shops={shops} categories={market.categories} searchQuery={searchQuery} favoriteIds={favoriteIds} onSearchChange={setSearchQuery} onOpenListing={openListing} onOpenShop={openShop} onCheckout={(next) => { setListing(next); navigate("checkout"); }} onChat={chatAbout} onSell={showSeller} onFavoriteToggle={(id) => void toggleFavorite(id)} />}
      {screen === "listing" && currentListing && <ListingDetail listing={currentListing} listings={listings} shops={shops} isFavorite={favoriteIds.includes(currentListing.id)} onFavoriteToggle={() => void toggleFavorite(currentListing.id)} onBack={() => navigate("browse")} onChat={() => chatAbout(currentListing)} onShop={() => { if (listingShop) openShop(listingShop); }} onCheckout={() => navigate("checkout")} onOpenListing={openListing} />}
      {screen === "shop" && currentShop && <ShopProfile shop={currentShop} listings={listings} canMessage={!samples} onBack={() => navigate("browse")} onOpenListing={openListing} onChat={() => openChat({ shopId: currentShop.id, shopName: currentShop.name })} />}
      {screen === "chat" && <Chat target={chatTarget} profile={profile} onRequireAuth={requireAuth} onLeaveTarget={() => setChatTarget(undefined)} />}
      {screen === "checkout" && currentListing && listingShop && <Checkout listing={currentListing} shop={listingShop} profile={profile} onRequireAuth={requireAuth} onBack={() => navigate("listing")} onDone={() => { setSearchQuery(""); market.refresh(); toast.success("Order placed. The seller has been told."); navigate("orders"); }} />}
      {screen === "orders" && <Orders searchQuery={searchQuery} orders={market.orders} profile={profile} onBrowse={showBuyer} onRequireAuth={requireAuth} onMessage={(order) => openChat({ shopId: order.shopId, shopName: order.shopName || "the seller" })} onChanged={market.refresh} />}
    </>
  );

  const notice = samples ? (
    <div role="status" className="border-b border-border bg-[hsl(var(--gold)/.18)]"><div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 font-body text-sm sm:px-6"><span className="min-w-0 flex-1 basis-64">{source === "waking" ? "Soko is waking up, which can take a minute. These are sample items until then." : "Soko can’t be reached right now. These are sample items, not real ones for sale."}</span>{source === "down" && <Button type="button" variant="outline" className="h-10 rounded-lg bg-card font-heading text-xs" onClick={market.refresh}>Try again</Button>}</div></div>
  ) : undefined;

  return (
    <>
      <AppShell notice={notice} mode={mode} screen={screen} searchQuery={searchQuery} hasUnread={hasUnread} notifications={market.notifications} profile={profile} onSearchChange={setSearchQuery} onNavigate={onNavigate} onModeChange={setMode} onMarkNotificationsRead={markNotificationsRead} onOpenAuth={requireAuth} onOpenAdmin={showAdmin} onOpenEditProfile={() => setEditProfileOpen(true)} onLogout={logout}>
        <AnimatePresence mode="wait">
          <motion.div
            key={mode === "seller" ? "seller" : mode === "admin" ? "admin" : screen}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {content}
          </motion.div>
        </AnimatePresence>
      </AppShell>
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} onAuthenticated={authenticated} />
      <EditProfileDialog open={editProfileOpen} profile={profile} onOpenChange={setEditProfileOpen} onUpdated={setProfile} onDeleted={() => signedOut("Your account has been deleted")} />
      <Toaster position="top-center" closeButton />
    </>
  );
}
