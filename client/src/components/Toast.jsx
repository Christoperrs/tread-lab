import React from 'react';

export default function Toast({ message, open }) {
  return (
    <p className={`note${open ? ' on' : ''}`} role="status" aria-live="polite">
      {message}
    </p>
  );
}
