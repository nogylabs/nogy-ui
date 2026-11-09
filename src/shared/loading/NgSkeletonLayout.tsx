import NgSkeleton from './NgSkeleton';

/** Screen-matched skeleton layouts — one system, seven configs (NG-751 Ph6). */
export type NgSkeletonLayoutId =
  | 'activity-mobile'
  | 'kanban'
  | 'scrum-backlog'
  | 'activity-table'
  | 'wiki-search-mobile'
  | 'wiki-tree'
  | 'wiki-page';

type Props = {
  layout: NgSkeletonLayoutId;
};

export default function NgSkeletonLayout({ layout }: Props) {
  switch (layout) {
    case 'activity-mobile':
      return (
        <div className="ng-skel-layout ng-skel-layout--activity-mobile">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="ng-skel-activity-card">
              <div className="ng-skel-activity-card__meta">
                <NgSkeleton tone="line" style={{ width: 16, height: 16, borderRadius: 4, maxWidth: 16 }} />
                <NgSkeleton tone="line" style={{ width: 72, maxWidth: 72 }} />
                <NgSkeleton tone="line" style={{ width: 56, maxWidth: 56, marginLeft: 'auto' }} />
              </div>
              <NgSkeleton tone="title" style={{ maxWidth: '88%', height: 16 }} />
              <NgSkeleton tone="line" style={{ maxWidth: '70%' }} />
              <div className="ng-skel-activity-card__footer">
                <NgSkeleton tone="line" style={{ width: 48, maxWidth: 48, height: 20, borderRadius: 10 }} />
                <NgSkeleton tone="line" style={{ width: 64, maxWidth: 64, height: 20, borderRadius: 10 }} />
                <NgSkeleton tone="line" style={{ width: 28, height: 28, borderRadius: '50%', maxWidth: 28, marginLeft: 'auto' }} />
              </div>
            </div>
          ))}
        </div>
      );

    case 'kanban':
      return (
        <div className="ng-skel-layout ng-skel-layout--kanban">
          {Array.from({ length: 3 }, (_, col) => (
            <div key={col} className="ng-skel-kanban-col">
              <div className="ng-skel-kanban-col__header">
                <NgSkeleton tone="title" style={{ maxWidth: '55%', height: 14 }} />
                <NgSkeleton tone="line" style={{ width: 24, maxWidth: 24, height: 18, borderRadius: 9 }} />
              </div>
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="ng-skel-kanban-card">
                  <div className="ng-skel-kanban-card__top">
                    <NgSkeleton tone="line" style={{ width: 14, height: 14, borderRadius: 3, maxWidth: 14 }} />
                    <NgSkeleton tone="line" style={{ width: 64, maxWidth: 64 }} />
                  </div>
                  <NgSkeleton tone="title" style={{ maxWidth: '92%', height: 14 }} />
                  <NgSkeleton tone="line" count={2} />
                </div>
              ))}
            </div>
          ))}
        </div>
      );

    case 'scrum-backlog':
      return (
        <div className="ng-skel-layout ng-skel-layout--scrum-backlog">
          {(['Sprint', 'Backlog'] as const).map((label) => (
            <div key={label} className="ng-skel-scrum-col">
              <div className="ng-skel-scrum-col__header">
                <NgSkeleton tone="title" style={{ maxWidth: 100, height: 14 }} />
                <NgSkeleton tone="line" style={{ width: 36, maxWidth: 36 }} />
              </div>
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="ng-skel-scrum-row">
                  <NgSkeleton tone="line" style={{ width: 14, height: 14, borderRadius: 3, maxWidth: 14 }} />
                  <div className="ng-skel-scrum-row__body">
                    <NgSkeleton tone="line" style={{ width: 56, maxWidth: 56 }} />
                    <NgSkeleton tone="title" style={{ maxWidth: '80%', height: 13 }} />
                  </div>
                  <NgSkeleton tone="line" style={{ width: 24, height: 24, borderRadius: '50%', maxWidth: 24 }} />
                </div>
              ))}
            </div>
          ))}
        </div>
      );

    case 'activity-table':
      return (
        <div className="ng-skel-layout ng-skel-layout--activity-table">
          <div className="ng-skel-table-head">
            <NgSkeleton tone="line" style={{ width: 18, maxWidth: 18, height: 18 }} />
            <NgSkeleton tone="line" style={{ maxWidth: 72 }} />
            <NgSkeleton tone="line" style={{ maxWidth: '28%' }} />
            <NgSkeleton tone="line" style={{ maxWidth: 80 }} />
            <NgSkeleton tone="line" style={{ maxWidth: 72 }} />
          </div>
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="ng-skel-table-row">
              <NgSkeleton tone="line" style={{ width: 18, maxWidth: 18, height: 18 }} />
              <NgSkeleton tone="line" style={{ maxWidth: 72 }} />
              <NgSkeleton tone="line" style={{ maxWidth: '40%' }} />
              <NgSkeleton tone="line" style={{ maxWidth: 88, height: 20, borderRadius: 10 }} />
              <NgSkeleton tone="line" style={{ width: 24, height: 24, borderRadius: '50%', maxWidth: 24 }} />
            </div>
          ))}
        </div>
      );

    case 'wiki-search-mobile':
      return (
        <div className="ng-skel-layout ng-skel-layout--wiki-search-mobile">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="ng-skel-wiki-feed-row">
              <NgSkeleton tone="line" style={{ width: 18, height: 18, borderRadius: 3, maxWidth: 18, flexShrink: 0 }} />
              <div className="ng-skel-wiki-feed-row__body">
                <NgSkeleton tone="title" style={{ maxWidth: '70%', height: 15 }} />
                <NgSkeleton tone="line" style={{ maxWidth: '45%', marginTop: 4 }} />
                <NgSkeleton tone="line" style={{ maxWidth: '85%', marginTop: 6 }} />
              </div>
            </div>
          ))}
        </div>
      );

    case 'wiki-tree':
      return (
        <div className="ng-skel-layout ng-skel-layout--wiki-tree">
          {Array.from({ length: 8 }, (_, i) => (
            <div
              key={i}
              className="ng-skel-wiki-tree-row"
              style={{ paddingLeft: 8 + (i % 3) * 14 }}
            >
              <NgSkeleton tone="line" style={{ width: 12, height: 12, borderRadius: 2, maxWidth: 12 }} />
              <NgSkeleton tone="line" style={{ maxWidth: `${70 - (i % 3) * 12}%`, height: 12 }} />
            </div>
          ))}
        </div>
      );

    case 'wiki-page':
      return (
        <div className="ng-skel-layout ng-skel-layout--wiki-page">
          <NgSkeleton tone="title" style={{ maxWidth: '42%', height: 28 }} />
          <NgSkeleton tone="line" style={{ maxWidth: '28%', height: 12, marginTop: 8 }} />
          <div className="ng-skel-wiki-page__body">
            <NgSkeleton tone="line" count={4} />
            <NgSkeleton tone="line" style={{ maxWidth: '72%' }} />
            <NgSkeleton tone="card" style={{ height: 96, marginTop: 12, borderRadius: 8 }} />
            <NgSkeleton tone="line" count={3} />
            <NgSkeleton tone="line" style={{ maxWidth: '55%' }} />
          </div>
        </div>
      );
  }
}
