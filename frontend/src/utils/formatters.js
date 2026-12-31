export function formatDate(dateString) {
  if (!dateString) return 'Unscheduled';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return 'Unscheduled';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function getInitials(name, email) {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function getRoleBadgeClass(role) {
  const key = String(role || '').toLowerCase();
  if (key === 'admin') return 'badge-role-admin';
  if (key === 'manager') return 'badge-role-manager';
  return 'badge-role-employee';
}
