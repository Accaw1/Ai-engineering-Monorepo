const tones = {
  flame: 'text-flame',
  light: 'text-[#ffd1ae]',
};

/** Consistent, high-contrast eyebrow label for public-site content sections. */
export function SectionEyebrow({ children, tone = 'flame', className = '' }) {
  return (
    <p className={`text-xs font-bold uppercase tracking-[0.16em] ${tones[tone]} ${className}`}>
      {children}
    </p>
  );
}
