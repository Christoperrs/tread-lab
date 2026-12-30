import React, { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { api } from './api.js';
import Preloader from './components/Preloader.jsx';
import CustomCursor from './components/CustomCursor.jsx';
import Header from './components/Header.jsx';
import HeroShow from './components/HeroShow.jsx';
import TryItOn from './components/TryItOn.jsx';
import Lookbook from './components/Lookbook.jsx';
import DropGallery from './components/DropGallery.jsx';
import FlashSale from './components/FlashSale.jsx';
import ShopGrid from './components/ShopGrid.jsx';
import ReviewsStack from './components/ReviewsStack.jsx';
import NextDrop from './components/NextDrop.jsx';
import Footer from './components/Footer.jsx';
import ProductModal from './components/ProductModal.jsx';
import BagDrawer from './components/BagDrawer.jsx';
import CheckoutModal from './components/CheckoutModal.jsx';
import AccountModal from './components/AccountModal.jsx';
import AdminStudio from './components/AdminStudio.jsx';
import ReviewModal from './components/ReviewModal.jsx';
import InfoModal from './components/InfoModal.jsx';
import Toast from './components/Toast.jsx';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const lenisRef = useRef(null);
  const toastTimerRef = useRef(null);

  const [storefront, setStorefront] = useState(null);
  const [cart, setCart] = useState({
    items: [],
    itemCount: 0,
    subtotal: 0,
    flashSavings: 0,
    shippingCost: 0,
    freeShippingThreshold: 200,
    remainingForFreeShipping: 200,
    freeShippingProgress: 0,
  });
  const [user, setUser] = useState(null);
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [addingKey, setAddingKey] = useState('');

  // UI & Overlay state
  const [activeCategory, setActiveCategory] = useState('All');
  const [menuOpen, setMenuOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [accountState, setAccountState] = useState({ open: false, tab: 'signin' });
  const [adminViewOpen, setAdminViewOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [infoTopic, setInfoTopic] = useState(null);
  const [quickView, setQuickView] = useState({ open: false, productIndex: 0, variantIndex: 0 });
  const [toast, setToast] = useState({ open: false, message: '' });

  const notify = useCallback((message) => {
    setToast({ open: true, message });
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, open: false }));
    }, 3000);
  }, []);

  const refreshStorefront = useCallback(async () => {
    const sf = await api.getStorefront();
    setStorefront(sf);
    requestAnimationFrame(() => ScrollTrigger.refresh());
  }, []);

  const refreshCart = useCallback(async () => {
    const c = await api.getCart();
    setCart(c);
  }, []);

  // Initial load from Express/SQLite API
  useEffect(() => {
    Promise.all([api.getStorefront(), api.getCart(), api.getMe()])
      .then(([sf, c, me]) => {
        setStorefront(sf);
        setCart(c);
        setUser(me.user || null);
        if (window.location.hash === '#admin' && me.user?.role === 'admin') {
          setAdminViewOpen(true);
        }
      })
      .catch((err) => {
        notify(err.message || 'Unable to connect to store server');
      });
  }, [notify]);

  const showAdminStudio = adminViewOpen && user?.role === 'admin';

  // Lenis smooth scroll wired to GSAP ScrollTrigger (only on storefront view)
  useEffect(() => {
    if (showAdminStudio) {
      document.documentElement.classList.remove('locked');
      return;
    }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;

    const lenis = new Lenis({
      duration: 1.15,
      smoothWheel: true,
    });
    lenisRef.current = lenis;
    lenis.on('scroll', ScrollTrigger.update);

    const raf = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [showAdminStudio]);

  // Refresh ScrollTrigger when storefront hydrates or exits Admin Studio
  useEffect(() => {
    if (!storefront || showAdminStudio) return;
    const t = setTimeout(() => ScrollTrigger.refresh(), 160);
    return () => clearTimeout(t);
  }, [storefront?.products?.length, storefront?.flashSales?.length, showAdminStudio]);

  // Lock background scroll while any overlay/drawer/menu is open
  const anyOverlayOpen =
    !showAdminStudio &&
    (menuOpen ||
      bagOpen ||
      checkoutOpen ||
      accountState.open ||
      reviewOpen ||
      Boolean(infoTopic) ||
      quickView.open);

  useEffect(() => {
    const html = document.documentElement;
    if (anyOverlayOpen) {
      html.classList.add('locked');
      lenisRef.current?.stop();
    } else {
      html.classList.remove('locked');
      lenisRef.current?.start();
    }
    return () => {
      html.classList.remove('locked');
      lenisRef.current?.start();
    };
  }, [anyOverlayOpen]);

  const handleOpenAdminStudio = () => {
    setAdminViewOpen(true);
    window.history.replaceState(null, '', '#admin');
  };

  const handleCloseAdminStudio = () => {
    setAdminViewOpen(false);
    window.history.replaceState(null, '', '#top');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleNavigate = (href) => {
    setMenuOpen(false);
    document.documentElement.classList.remove('locked');
    lenisRef.current?.start();
    const id = href.replace('#', '');
    requestAnimationFrame(() => {
      if (!id || id === 'top') {
        if (lenisRef.current) lenisRef.current.scrollTo(0, { immediate: false });
        else window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const target = document.getElementById(id);
      if (target) {
        if (lenisRef.current) lenisRef.current.scrollTo(target, { immediate: false });
        else target.scrollIntoView({ behavior: 'smooth' });
      }
    });
  };

  const handleOpenProduct = (product, variantIndex = 0) => {
    if (!storefront) return;
    const idx = storefront.products.findIndex((p) => p.id === product.id);
    if (idx >= 0) {
      setQuickView({ open: true, productIndex: idx, variantIndex });
    }
  };

  const handleAddToCart = async (variant, sizeLabel) => {
    const key = `${variant.id}-${sizeLabel}`;
    setAddingKey(key);
    try {
      const updated = await api.addToCart(variant.id, sizeLabel, 1);
      setCart(updated);
      const prod = storefront?.products?.find((p) => p.id === variant.productId);
      notify(`${prod?.name || 'Pair'}, EU ${sizeLabel} is in your bag`);
    } catch (err) {
      notify(err.message);
    } finally {
      setAddingKey('');
    }
  };

  const handleUpdateQty = async (itemId, qty) => {
    try {
      const updated = await api.updateCartItem(itemId, qty);
      setCart(updated);
      if (updated.itemCount === 0) setAppliedPromo(null);
    } catch (err) {
      notify(err.message);
    }
  };

  const handleRemoveItem = async (itemId) => {
    try {
      const updated = await api.removeCartItem(itemId);
      setCart(updated);
      if (updated.itemCount === 0) setAppliedPromo(null);
    } catch (err) {
      notify(err.message);
    }
  };

  const handleAuthChange = async (nextUser) => {
    setUser(nextUser);
    await refreshCart();
  };

  const handleAdminLogout = async () => {
    await api.logout();
    setUser(null);
    setAdminViewOpen(false);
    window.history.replaceState(null, '', '#top');
    await refreshCart();
    notify('Signed out');
  };

  const handleOrderSuccess = async (order) => {
    setAppliedPromo(null);
    await Promise.all([refreshCart(), refreshStorefront()]);
    notify(`Order ${order.orderNumber} confirmed!`);
  };

  const products = storefront?.products || [];
  const tryProduct = products.find((p) => p.isFeaturedTry) || products[0];

  if (showAdminStudio) {
    return (
      <>
        <AdminStudio
          user={user}
          onBackToStore={handleCloseAdminStudio}
          onLogout={handleAdminLogout}
          onCatalogMutated={async () => {
            await Promise.all([refreshStorefront(), refreshCart()]);
          }}
          onNotify={notify}
        />
        <Toast message={toast.message} open={toast.open} />
      </>
    );
  }

  return (
    <>
      <Preloader ready={Boolean(storefront)} />
      <CustomCursor />

      <Header
        itemCount={cart.itemCount}
        user={user}
        menuOpen={menuOpen}
        onToggleMenu={(val) => setMenuOpen((prev) => (typeof val === 'boolean' ? val : !prev))}
        onOpenBag={() => setBagOpen(true)}
        onOpenAccount={() => setAccountState({ open: true, tab: user ? 'orders' : 'signin' })}
        onOpenAdmin={handleOpenAdminStudio}
        onNavigate={handleNavigate}
      />

      <main>
        <HeroShow
          products={products}
          onAddToCart={handleAddToCart}
          onOpenProduct={handleOpenProduct}
          addingKey={addingKey}
        />

        <TryItOn
          product={tryProduct}
          onAddToCart={handleAddToCart}
          addingKey={addingKey}
        />

        <Lookbook
          spots={storefront?.lookbook || []}
          products={products}
          onOpenProduct={handleOpenProduct}
        />

        <DropGallery products={products} onOpenProduct={handleOpenProduct} />

        <FlashSale
          flashSales={storefront?.flashSales || []}
          products={products}
          onOpenProduct={handleOpenProduct}
          onAddToCart={handleAddToCart}
          addingKey={addingKey}
        />

        <ShopGrid
          products={products}
          activeCategory={activeCategory}
          onSelectCategory={setActiveCategory}
          onOpenProduct={handleOpenProduct}
          onAddToCart={handleAddToCart}
          addingKey={addingKey}
        />

        <ReviewsStack
          reviews={storefront?.reviews || []}
          stats={storefront?.stats}
          onOpenReviewModal={() => setReviewOpen(true)}
        />

        <NextDrop drop={storefront?.drop} onNotify={notify} />
      </main>

      <Footer
        onFilterShop={(cat) => setActiveCategory(cat)}
        onOpenInfo={(topic) => setInfoTopic(topic)}
        onOpenAccount={(tab) => setAccountState({ open: true, tab })}
      />

      <ProductModal
        open={quickView.open}
        products={products}
        productIndex={quickView.productIndex}
        initialVariantIndex={quickView.variantIndex}
        onChangeProduct={(idx) => setQuickView((prev) => ({ ...prev, productIndex: idx, variantIndex: 0 }))}
        onClose={() => setQuickView((prev) => ({ ...prev, open: false }))}
        onAddToCart={handleAddToCart}
        addingKey={addingKey}
      />

      <BagDrawer
        open={bagOpen}
        cart={cart}
        activePromos={storefront?.activePromos || []}
        appliedPromo={appliedPromo}
        onApplyPromo={(promo) => setAppliedPromo(promo)}
        onClearPromo={() => setAppliedPromo(null)}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onCheckout={() => {
          setBagOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        cart={cart}
        user={user}
        appliedPromo={appliedPromo}
        onClose={() => setCheckoutOpen(false)}
        onOrderSuccess={handleOrderSuccess}
      />

      <AccountModal
        open={accountState.open}
        initialTab={accountState.tab}
        user={user}
        onClose={() => setAccountState((prev) => ({ ...prev, open: false }))}
        onAuthChange={handleAuthChange}
        onOpenAdminStudio={handleOpenAdminStudio}
        onCatalogMutated={refreshStorefront}
        onNotify={notify}
      />

      <ReviewModal
        open={reviewOpen}
        products={products}
        user={user}
        onClose={() => setReviewOpen(false)}
        onReviewSubmitted={async () => {
          await refreshStorefront();
          notify('Thank you — your review is live!');
        }}
      />

      <InfoModal topic={infoTopic} onClose={() => setInfoTopic(null)} />

      <Toast message={toast.message} open={toast.open} />
    </>
  );
}
