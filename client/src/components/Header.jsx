import React, { useEffect, useState } from 'react';

const NAV_LINKS = [
  { href: '#top', label: 'Home', id: 'top' },
  { href: '#flash-sale', label: 'Flash Sale', id: 'flash-sale' },
  { href: '#shop', label: 'Shop', id: 'shop' },
  { href: '#lookbook', label: 'Lookbook', id: 'lookbook' },
  { href: '#gallery', label: 'Drops', id: 'gallery' },
  { href: '#reviews', label: 'Reviews', id: 'reviews' },
];

export default function Header({
  itemCount,
  user,
  onOpenBag,
  onOpenAccount,
  onOpenAdmin,
  menuOpen,
  onToggleMenu,
  onNavigate,
}) {
  const [solid, setSolid] = useState(false);
  const [active, setActive] = useState('top');

  useEffect(() => {
    const onScroll = () => {
      setSolid(window.scrollY > 40);
      const ids = ['reviews', 'shop', 'flash-sale', 'gallery', 'lookbook'];
      let next = 'top';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.42) {
          next = id;
          break;
        }
      }
      setActive(next);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLinkClick = (e, href) => {
    e.preventDefault();
    onNavigate(href);
  };

  return (
    <header className={`top${solid ? ' solid' : ''}`}>
      <a className="brand" href="#top" onClick={(e) => handleLinkClick(e, '#top')}>
        TREAD LAB<i>.</i>
      </a>

      <nav aria-label="Main">
        {NAV_LINKS.map((link) => (
          <a
            key={link.id}
            href={link.href}
            aria-current={active === link.id ? 'page' : undefined}
            onClick={(e) => handleLinkClick(e, link.href)}
          >
            {link.label}
          </a>
        ))}
      </nav>

      <div className="icons">
        {user?.role === 'admin' && (
          <button type="button" className="admin-nav-pill" onClick={onOpenAdmin}>
            Admin
          </button>
        )}

        <button
          type="button"
          className="icon-btn"
          aria-label={user ? `Account (${user.fullName})` : 'Account'}
          onClick={onOpenAccount}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <circle cx="12" cy="10" r="3.2" />
            <path d="M6.5 18.2c1.4-2 3.3-3 5.5-3s4.1 1 5.5 3" />
          </svg>
          {user && <span className="signed-dot" aria-hidden="true" />}
        </button>

        <button
          type="button"
          className="bag"
          aria-label={`Bag, ${itemCount} item${itemCount === 1 ? '' : 's'}`}
          onClick={onOpenBag}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 8h14l-1 12H6L5 8Z" />
            <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
          </svg>
          {itemCount > 0 && <b>{itemCount}</b>}
        </button>

        <button
          type="button"
          className="menu-btn"
          aria-label="Menu"
          aria-expanded={menuOpen}
          onClick={onToggleMenu}
        >
          <i />
          <i />
        </button>
      </div>

      <nav className={`menu${menuOpen ? ' open' : ''}`} aria-label="Mobile menu" aria-hidden={!menuOpen}>
        {NAV_LINKS.map((link) => (
          <a
            key={link.id}
            href={link.href}
            tabIndex={menuOpen ? 0 : -1}
            onClick={(e) => {
              handleLinkClick(e, link.href);
              onToggleMenu(false);
            }}
          >
            {link.label}
          </a>
        ))}
        {user?.role === 'admin' && (
          <button
            type="button"
            className="btn"
            style={{ alignSelf: 'flex-start', marginTop: '14px' }}
            onClick={() => {
              onToggleMenu(false);
              onOpenAdmin();
            }}
          >
            Open Admin Studio →
          </button>
        )}
        <p>New pairs every Friday · Small runs</p>
      </nav>
    </header>
  );
}
