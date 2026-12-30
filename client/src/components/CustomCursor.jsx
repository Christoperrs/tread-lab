import React, { useEffect, useRef } from 'react';

export default function CustomCursor() {
  const cursorRef = useRef(null);
  const labelRef = useRef(null);

  useEffect(() => {
    if (window.matchMedia?.('(pointer: coarse)').matches) return;
    const el = cursorRef.current;
    const lbl = labelRef.current;
    if (!el || !lbl) return;

    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let tx = x;
    let ty = y;
    let rafId = 0;

    const tick = () => {
      x += (tx - x) * 0.22;
      y += (ty - y) * 0.22;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      rafId = requestAnimationFrame(tick);
    };

    const onMove = (e) => {
      tx = e.clientX;
      ty = e.clientY;
      el.classList.add('on');
      const target = e.target?.closest?.('[data-cursor]');
      if (target) {
        const text = target.getAttribute('data-cursor') || 'View';
        lbl.textContent = text;
        el.classList.add('big');
      } else {
        el.classList.remove('big');
      }
    };

    const onLeave = () => el.classList.remove('on', 'big');

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    rafId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div ref={cursorRef} className="cursor" aria-hidden="true">
      <span ref={lblPlaceholderRef(labelRef)}>View</span>
    </div>
  );
}

function lblPlaceholderRef(ref) {
  return ref;
}
