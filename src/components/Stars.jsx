import { useState } from 'react';
import { Star } from 'lucide-react';

export default function Stars({ value = 0, size = 15, className = '' }) {
  const percentage = Math.max(0, Math.min(100, (Number(value) / 5) * 100));
  const icons = [0, 1, 2, 3, 4].map((i) => (
    <Star key={i} size={size} strokeWidth={1.8} aria-hidden="true" />
  ));
  return (
    <span
      className={`stars ${className}`}
      style={{ '--star-size': `${size}px`, '--star-percent': `${percentage}%` }}
      role="img"
      aria-label={`${Number(value).toFixed(1)} out of 5 stars`}
    >
      <span className="stars-base">{icons}</span>
      <span className="stars-fill">{icons}</span>
    </span>
  );
}

export function RatingInput({ value = 0, onChange, disabled = false, size = 26 }) {
  const [hovered, setHovered] = useState(0);
  const shown = hovered || value || 0;
  return (
    <div className="rating-input" role="group" aria-label="Rate this recipe" onMouseLeave={() => setHovered(0)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          className={`rating-star ${star <= shown ? 'is-on' : ''}`}
          aria-label={`${star} star${star === 1 ? '' : 's'}`}
          aria-pressed={value === star}
          disabled={disabled}
          onMouseEnter={() => setHovered(star)}
          onFocus={() => setHovered(star)}
          onBlur={() => setHovered(0)}
          onClick={() => onChange(star)}
        >
          <Star size={size} strokeWidth={1.7} fill={star <= shown ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
