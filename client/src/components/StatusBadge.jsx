// Colored pill badge showing a project's current workflow stage.
const ALLOWED_STATUSES = ['editing', 'review', 'delivered', 'paid'];

export default function StatusBadge({ status }) {
  const safeStatus = ALLOWED_STATUSES.includes(status) ? status : 'editing';
  return <span className={`badge badge-${safeStatus}`}>{safeStatus}</span>;
}
