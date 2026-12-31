import { useState } from 'react';
import { getInitials } from '../utils/formatters';

export function UserAvatar({ name, email, picture, size = 'md' }) {
  const [imgError, setImgError] = useState(false);

  if (picture && !imgError) {
    return (
      <img
        src={picture}
        alt={name || email || 'User profile'}
        className={`user-avatar user-avatar-${size}`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
      />
    );
  }

  return (
    <span className={`user-avatar user-avatar-fallback user-avatar-${size}`} aria-hidden="true">
      {getInitials(name, email)}
    </span>
  );
}
