const sizes = '(max-width: 767px) 100vw, 50vw';

/** Shared responsive, dimensioned image for the two repeated food photographs. */
export function FoodImage({ className, alt, loading = 'lazy', fetchPriority }) {
  return (
    <img
      className={className}
      src="/images/brasaland-grill-900.webp"
      srcSet="/images/brasaland-grill-640.webp 640w, /images/brasaland-grill-900.webp 900w"
      sizes={sizes}
      alt={alt}
      width="900"
      height="1350"
      loading={loading}
      fetchPriority={fetchPriority}
      decoding="async"
    />
  );
}
