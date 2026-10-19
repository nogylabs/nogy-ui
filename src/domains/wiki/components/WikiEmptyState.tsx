import { BookOpen } from 'lucide-react';

export default function WikiEmptyState() {
  return (
    <div className="wiki-empty-state">
      <div>
        <BookOpen size={48} strokeWidth={1.25} color="#98a2b3" style={{ opacity: 0.35 }} />
        <p>Select a page from the sidebar</p>
      </div>
    </div>
  );
}
