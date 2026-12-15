import React from 'react';

export const LogoMark = ({ className = 'w-8 h-8' }) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="40" height="40" rx="11" fill="#003893" />
    <circle cx="19" cy="18.5" r="10.5" stroke="#FFFFFF" strokeWidth="2.4" />
    <path d="M26.5 26L32 31.5" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
    <path
      d="M19 10.5C15.41 10.5 12.5 13.41 12.5 17C12.5 21.45 19 27.5 19 27.5C19 27.5 25.5 21.45 25.5 17C25.5 13.41 22.59 10.5 19 10.5Z"
      fill="#DC143C"
    />
    <path
      d="M19 20.6C19 20.6 15.6 18.45 15.6 16.35C15.6 15.25 16.45 14.45 17.45 14.45C18.12 14.45 18.72 14.82 19 15.35C19.28 14.82 19.88 14.45 20.55 14.45C21.55 14.45 22.4 15.25 22.4 16.35C22.4 18.45 19 20.6 19 20.6Z"
      fill="#FFFFFF"
    />
  </svg>
);
