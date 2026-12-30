import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { api } from '../api.js';

function computeRemaining(targetIso) {
  const target = targetIso ? new Date(targetIso).getTime() : Date.now() + 3 * 86400_000;
  const diff = Math.max(0, target - Date.now());
  const days = Math.floor(diff / 86400_000);
  const hours = Math.floor((diff % 86400_000) / 3600_000);
  const min = Math.floor((diff % 3600_000) / 60_000);
  const sec = Math.floor((diff % 60_000) / 1000);
  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    min: String(min).padStart(2, '0'),
    sec: String(sec).padStart(2, '0'),
  };
}

export default function NextDrop({ drop, onNotify }) {
  const trackRef = useRef(null);
  const tweenRef = useRef(null);
  const [paused, setPaused] = useState(false);
  const [time, setTime] = useState(() => computeRemaining(drop?.targetDate));
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | subscribed | duplicate | error
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setTime(computeRemaining(drop?.targetDate));
    const timer = setInterval(() => setTime(computeRemaining(drop?.targetDate)), 1000);
    return () => clearInterval(timer);
  }, [drop?.targetDate]);

  useLayoutEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !trackRef.current) return;
    tweenRef.current = gsap.to(trackRef.current, {
      xPercent: -50,
      duration: 24,
      ease: 'none',
      repeat: -1,
    });
    return () => tweenRef.current?.kill();
  }, []);

  const toggleMarquee = () => {
    const next = !paused;
    setPaused(next);
    if (tweenRef.current) {
      if (next) tweenRef.current.pause();
      else tweenRef.current.play();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim() || !e.currentTarget.checkValidity()) {
      setErrorMsg('Enter an email address in the format you@example.com.');
      return;
    }
    setStatus('loading');
    try {
      const res = await api.joinWaitlist(email.trim());
      setStatus(res.alreadySubscribed ? 'duplicate' : 'subscribed');
      onNotify?.(
        res.alreadySubscribed ? "You're already on Friday's list" : "You're on the list for Drop 43"
      );
    } catch (err) {
      setStatus('error');
      setErrorMsg(err.message);
    }
  };

  const marqueeItems = (
    <>
      <img className="band-pic" src="/images/shoes/slide-bone.jpg" alt="" />
      <span className="band-word">SMALL RUNS</span>
      <img className="band-pic" src="/images/shoes/court-cobalt.jpg" alt="" />
      <span className="band-word">NO SEASONS</span>
      <img className="band-pic" src="/images/shoes/high-sand.jpg" alt="" />
      <span className="band-word">NEW EVERY FRIDAY</span>
    </>
  );

  const isDone = status === 'subscribed' || status === 'duplicate';

  return (
    <section className="drop" aria-label="The next drop">
      <div className="band">
        <button type="button" className="band-ctrl" onClick={toggleMarquee}>
          {paused ? 'Play' : 'Pause'}
        </button>
        <div ref={trackRef} className="band-track" aria-hidden="true">
          {marqueeItems}
          {marqueeItems}
        </div>
      </div>

      <div className="drop-card">
        <p className="kick">The next drop</p>
        <h2>{drop?.title || 'Friday, 6 pm'}</h2>

        <div className="count" role="timer" aria-live="off">
          <div>
            <b>{time.days}</b>
            <span>days</span>
          </div>
          <div>
            <b>{time.hours}</b>
            <span>hours</span>
          </div>
          <div>
            <b>{time.min}</b>
            <span>min</span>
          </div>
          <div>
            <b>{time.sec}</b>
            <span>sec</span>
          </div>
        </div>

        <p className="line">
          Eight new pairs, made once. Leave your email and get pinged the minute they go live.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="drop-email" className="sr">
            Email address
          </label>
          <input
            id="drop-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="Your email"
            value={email}
            disabled={isDone}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
          />
          <button type="submit" className="btn" disabled={isDone || status === 'loading'}>
            {isDone
              ? "You're on the list"
              : status === 'loading'
                ? 'Saving…'
                : 'Remind me'}
          </button>
        </form>

        {errorMsg && (
          <p className="waitlist-error" role="alert">
            {errorMsg}
          </p>
        )}
        {status === 'subscribed' && (
          <p className="waitlist-ok" role="status">
            Saved — we'll alert {email} right before Friday 6 pm.
          </p>
        )}
        {status === 'duplicate' && (
          <p className="waitlist-ok" role="status">
            {email} is already registered for the next drop.
          </p>
        )}
      </div>
    </section>
  );
}
