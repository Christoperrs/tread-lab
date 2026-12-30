import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

export default function Preloader({ ready }) {
  const [done, setDone] = useState(false);
  const [count, setCount] = useState(0);
  const rootRef = useRef(null);
  const startedRef = useRef(false);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setDone(true);
      return;
    }
    if (startedRef.current) return;
    startedRef.current = true;

    const obj = { val: 0 };
    const tl = gsap.timeline();
    tl.to(obj, {
      val: 100,
      duration: 0.9,
      ease: 'power2.inOut',
      onUpdate: () => setCount(Math.round(obj.val)),
    });
    return () => tl.kill();
  }, []);

  useEffect(() => {
    if (!ready || done || count < 100 || !rootRef.current) return;
    const tl = gsap.to(rootRef.current, {
      clipPath: 'inset(0 0 100% 0)',
      duration: 0.75,
      ease: 'expo.inOut',
      onComplete: () => setDone(true),
    });
    return () => tl.kill();
  }, [ready, count, done]);

  if (done) return null;

  return (
    <div ref={rootRef} className="loader" aria-hidden="true">
      <p className="l-brand">
        TREAD LAB<i>.</i>
      </p>
      <p className="l-count">{String(count).padStart(3, '0')}</p>
    </div>
  );
}
