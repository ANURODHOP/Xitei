import React from 'react';

const CategoryIcon = ({ name = '', className = 'h-6 w-6' }) => {
  const lower = name.toLowerCase();

  if (lower.includes('shoe') || lower.includes('foot')) {
    return (
      <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5h18v1.75a1.25 1.25 0 01-1.25 1.25H4.25A1.25 1.25 0 013 18.25V16.5zm0 0l2.2-6.5c.35-1.05 1.32-1.75 2.43-1.75h1.12l1.5 2.25h3.5c1.5 0 2.95.62 4.05 1.72L21 14.5v2H3z" />
      </svg>
    );
  }

  if (lower.includes('fashion') || lower.includes('apparel') || lower.includes('cloth')) {
    return (
      <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 4l4 3-2 4-2-1v10H8V10l-2 1-2-4 4-3c1 1.3 2.3 2 4 2s3-.7 4-2z" />
      </svg>
    );
  }

  if (lower.includes('snack') || lower.includes('food') || lower.includes('drink')) {
    return (
      <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 13h16a2 2 0 012 2v1a2 2 0 01-2 2H4a2 2 0 01-2-2v-1a2 2 0 012-2zm2-3a6 6 0 0112 0H6zm-1 8h14" />
      </svg>
    );
  }

  if (lower.includes('station') || lower.includes('book') || lower.includes('office')) {
    return (
      <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
      </svg>
    );
  }

  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
    </svg>
  );
};

export default CategoryIcon;
