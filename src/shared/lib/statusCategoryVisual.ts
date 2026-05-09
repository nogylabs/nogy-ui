/**
 * Visual tokens for ActivityStatus.category (TODO, IN_PROGRESS, BLOCKED, WAITING, DONE).
 * Aligns with domain semantics; safe fallback for unknown values.
 */
export type StatusCategoryChipColors = {
  background: string;
  border: string;
  text: string;
  grip: string;
};

const NEUTRAL: StatusCategoryChipColors = {
  background: '#F9FAFB',
  border: '#EAECF0',
  text: '#374151',
  grip: '#667085',
};

export function getStatusCategoryChipColors(category: string): StatusCategoryChipColors {
  const c = (category || '').toUpperCase();
  switch (c) {
    case 'TODO':
      return {
        background: '#F3F4F6',
        border: '#E5E7EB',
        text: '#1F2937',
        grip: '#6B7280',
      };
    case 'IN_PROGRESS':
      return {
        background: '#EFF6FF',
        border: '#BFDBFE',
        text: '#1E3A8A',
        grip: '#2563EB',
      };
    case 'BLOCKED':
      return {
        background: '#FEF2F2',
        border: '#FECACA',
        text: '#7F1D1D',
        grip: '#DC2626',
      };
    case 'WAITING':
      return {
        background: '#FFFBEB',
        border: '#FDE68A',
        text: '#78350F',
        grip: '#D97706',
      };
    case 'DONE':
      return {
        background: '#ECFDF5',
        border: '#A7F3D0',
        text: '#064E3B',
        grip: '#059669',
      };
    default:
      return NEUTRAL;
  }
}
