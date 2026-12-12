// Shared currency (INR), date, greeting, initials, and deadline chip helpers.
const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatINR(amount) {
  return inrFormatter.format(Number(amount) || 0);
}

export function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function toInputDate(value) {
  return value ? String(value).slice(0, 10) : '';
}

export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getDeadlineChip(deadline, status) {
  if (!deadline || status === 'delivered' || status === 'paid') return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(deadline);
  target.setHours(0, 0, 0, 0);

  const diffDays = Math.round((target - today) / (24 * 60 * 60 * 1000));

  if (diffDays < 0) {
    const days = Math.abs(diffDays);
    return {
      label: `Overdue by ${days} ${days === 1 ? 'day' : 'days'}`,
      tone: 'danger',
    };
  }
  if (diffDays === 0) return { label: 'Due today', tone: 'warning' };
  if (diffDays === 1) return { label: 'Due tomorrow', tone: 'warning' };
  if (diffDays <= 7) return { label: `Due in ${diffDays} days`, tone: 'neutral' };
  return null;
}
