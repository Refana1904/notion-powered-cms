export function BrandMark({ size = 32 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#18181B" />
      <rect x="7" y="8" width="22" height="20" rx="3.5" stroke="#FAFAF9" strokeWidth="1.7" />
      <path d="M12.5 22.5V13.5L19 22.5V13.5" stroke="#FAFAF9" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24" cy="14" r="2.75" fill="#E5A00D" />
      <line x1="22.5" y1="21.5" x2="25.5" y2="21.5" stroke="#E5A00D" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}
