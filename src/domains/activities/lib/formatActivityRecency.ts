export function formatActivityRecency(
  iso: string | null | undefined,
  now = new Date(),
): { label: string; title: string } {
  if (!iso) return { label: '', title: '' };
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { label: '', title: '' };
  const title = date.toLocaleString();
  const delta = now.getTime() - date.getTime();
  const day = 24 * 60 * 60 * 1000;
  if (delta >= 0 && delta < day) {
    const minutes = Math.max(1, Math.floor(delta / 60000));
    if (minutes < 60) return { label: `${minutes}m`, title };
    return { label: `${Math.floor(minutes / 60)}h`, title };
  }
  const sameYear = date.getFullYear() === now.getFullYear();
  return {
    label: date.toLocaleDateString(undefined, sameYear
      ? { month: 'short', day: 'numeric' }
      : { month: 'short', day: 'numeric', year: 'numeric' }),
    title,
  };
}

export function activityRecencyEventLabel(type: string | null | undefined): string {
  switch (type) {
    case 'COMMENTED':
      return 'Comment';
    case 'STATUS':
      return 'Status';
    case 'ASSIGNED':
      return 'Assigned';
    case 'PRIORITY':
      return 'Priority';
    case 'CREATED':
      return 'Created';
    default:
      return 'Updated';
  }
}

export function plainActivityPreview(value: string | null | undefined): string {
  return (value || '')
    .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
