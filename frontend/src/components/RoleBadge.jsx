import { Shield, Users, User } from 'lucide-react';
import { getRoleBadgeClass } from '../utils/formatters';

export function RoleBadge({ role, size = 'md', showIcon = true }) {
  const normalized = role || 'Employee';
  const Icon =
    normalized === 'Admin' ? Shield : normalized === 'Manager' ? Users : User;

  return (
    <span className={`role-badge ${getRoleBadgeClass(normalized)} role-badge-${size}`}>
      {showIcon && <Icon size={size === 'sm' ? 11 : 12} strokeWidth={2.2} />}
      <span>{normalized}</span>
    </span>
  );
}
