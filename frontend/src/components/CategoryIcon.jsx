import React from 'react';

const CategoryIcon = ({ name = '', className = 'h-6 w-6' }) => {
  const lower = name.toLowerCase();

  if (lower.includes('dairy') || lower.includes('milk') || lower.includes('bakery') || lower.includes('bread')) {
    return (
      <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 3h8l1 4v13a1 1 0 01-1 1H8a1 1 0 01-1-1V7l1-4zm-1 4h10M9 12h6" />
      </svg>
    );
  }

  if (lower.includes('personal') || lower.includes('care') || lower.includes('hygiene') || lower.includes('soap')) {
    return (
      <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3s6 6.2 6 11a6 6 0 11-12 0c0-4.8 6-11 6-11zm-2 12a2 2 0 002 2" />
      </svg>
    );
  }

  if (lower.includes('chocolate') || lower.includes('sweet') || lower.includes('candy')) {
    return (
      <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 3h12a1 1 0 011 1v16a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1zm0 6h12M6 15h12M12 3v18" />
      </svg>
    );
  }

  if (lower.includes('beverage') || lower.includes('drink') || lower.includes('cola')) {
    return (
      <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h8l-1 13H9L8 7zm1-4h6v2H9V3zm5 0l2-2" />
      </svg>
    );
  }

  if (lower.includes('instant') || lower.includes('noodle') || lower.includes('meal')) {
    return (
      <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 12h16a8 8 0 01-16 0zm3-4V5m5 3V4m5 4V5" />
      </svg>
    );
  }

  if (lower.includes('snack') || lower.includes('chip') || lower.includes('biscuit')) {
    return (
      <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 13h16a2 2 0 012 2v1a2 2 0 01-2 2H4a2 2 0 01-2-2v-1a2 2 0 012-2zm2-3a6 6 0 0112 0H6zm-1 8h14" />
      </svg>
    );
  }

  if (lower.includes('station') || lower.includes('book') || lower.includes('pen') || lower.includes('suppl')) {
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
