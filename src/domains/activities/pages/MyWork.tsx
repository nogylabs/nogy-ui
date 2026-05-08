import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, Filter, Settings, X } from 'lucide-react';

import QuickActivitiesPanel from '../components/quick-activities/QuickActivitiesPanel';
import type { ActivityQuickItem } from '../components/quick-activities/activityQuickTypes';
import MyWorkQuickFiltersBar from '../components/my-work/MyWorkQuickFiltersBar';
import type { UiPreferencesV1 } from '../../../shared/lib/uiPreferences';
import { usePreferences } from '../../../shared/lib/usePreferences';
import StatusLabel from '../../../shared/components/StatusLabel';
import ActionButton from '../../../shared/components/ActionButton';

type ActivityStatusCategoryKey = 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'WAITING' | 'DONE';
type MyWorkQuadrantId = 'needsAttention' | 'activeWork' | 'readyToStart' | 'waiting';

type StatusMeta = {
  key: string; // ActivityStatus.key
  name: string; // ActivityStatus.name
  category: ActivityStatusCategoryKey; // ActivityStatus.category
};

type QuadrantPrefs = {
  statusCategory?: ActivityStatusCategoryKey[];
  statusKeys?: string[];
};

type WorkItem = ActivityQuickItem & {
  id: string;
  statusKey: string;
};

function withDefaults(prefs: UiPreferencesV1): Required<Pick<UiPreferencesV1, 'myWork'>> {
  const defaultQuadrants: Record<MyWorkQuadrantId, QuadrantPrefs> = {
    needsAttention: { statusKeys: ['BLOCKED', 'WAITING', 'ON_HOLD'] },
    activeWork: { statusCategory: ['IN_PROGRESS'], statusKeys: ['IN_PROGRESS', 'REOPENED'] },
    readyToStart: { statusCategory: ['TODO'], statusKeys: ['TODO', 'OPEN'] },
    waiting: { statusKeys: ['WAITING', 'IN_REVIEW'] },
  };

  const incoming = prefs.myWork?.quadrants as any;
  const quadrants: Record<MyWorkQuadrantId, QuadrantPrefs> = {
    ...defaultQuadrants,
    ...(incoming && typeof incoming === 'object' ? incoming : {}),
  };

  return {
    myWork: prefs.myWork ?? {
      version: 1,
      quadrants,
    },
  };
}

export default function MyWork() {
  const navigate = useNavigate();

  const allCategories: ActivityStatusCategoryKey[] = ['TODO', 'IN_PROGRESS', 'BLOCKED', 'WAITING', 'DONE'];
  const [statuses, setStatuses] = useState<StatusMeta[]>([
    { key: 'TODO', name: 'To Do', category: 'TODO' },
    { key: 'IN_PROGRESS', name: 'In Progress', category: 'IN_PROGRESS' },
    { key: 'IN_REVIEW', name: 'In Review', category: 'IN_PROGRESS' },
    { key: 'DONE', name: 'Done', category: 'DONE' },
    { key: 'BLOCKED', name: 'Blocked', category: 'BLOCKED' },
    { key: 'WAITING', name: 'Waiting', category: 'WAITING' },
  ]);

  const { preferences: prefs, syncState, setNamespace } = usePreferences();
  const defaults = useMemo(() => withDefaults((prefs || ({ version: 1 } as UiPreferencesV1)) as UiPreferencesV1), [prefs]);
  const [quadrants, setQuadrants] = useState<Record<MyWorkQuadrantId, QuadrantPrefs>>(
    () => (defaults.myWork.quadrants as any) ?? {},
  );
  const [customizeOpen, setCustomizeOpen] = useState(false);

  useEffect(() => {
    // Source statuses from the same catalogue as /settings/activity-statuses (system + custom).
    let cancelled = false;
    const run = async () => {
      try {
        const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
        const res = await fetch(`${base}/api/workspace-settings/activity-statuses`, { credentials: 'include' });
        if (!res.ok) return;
        const data = (await res.json()) as Array<{ key: string; name: string; category: ActivityStatusCategoryKey }>;
        if (cancelled) return;
        const next = Array.isArray(data)
          ? data
              .filter((s) => s && typeof s.key === 'string' && typeof s.name === 'string' && typeof s.category === 'string')
              .map((s) => ({ key: s.key, name: s.name, category: s.category }))
          : [];
        if (next.length) setStatuses(next);
      } catch {
        // keep fallback list
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    // When preferences snapshot changes (local cache or server hydration), update runtime quadrants.
    setQuadrants((defaults.myWork.quadrants as any) ?? {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs?.myWork, syncState]);

  const handleSaveQuadrants = async (nextQuadrants: Record<MyWorkQuadrantId, QuadrantPrefs>) => {
    setQuadrants(nextQuadrants);
    if (syncState === 'hydrated') {
      await setNamespace('myWork', { version: 1, quadrants: nextQuadrants } as any, { source: 'user' });
    }
    setCustomizeOpen(false);
  };

  const [items, setItems] = useState<WorkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
        const response = await fetch(`${base}/api/my-work/activities?limit=200`, { credentials: 'include' });
        if (!response.ok) {
          throw new Error(`Failed to load My Work activities (${response.status})`);
        }
        const data = (await response.json()) as Array<
          ActivityQuickItem & { statusKey: string }
        >;
        if (!cancelled) {
          // Create a stable id for React keys if needed.
          setItems(
            (Array.isArray(data) ? data : []).map((a) => ({
              ...a,
              id: a.activityKey,
            })),
          );
        }
      } catch (e: any) {
        console.error(e);
        if (!cancelled) setLoadError(e?.message || 'Failed to load activities');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const sectionItems = useMemo(() => {
    const match = (q: MyWorkQuadrantId, item: WorkItem) => {
      const qcfg = (quadrants as any)?.[q] as QuadrantPrefs | undefined;
      const cats = qcfg?.statusCategory ?? [];
      const keys = qcfg?.statusKeys ?? [];
      return cats.includes(item.statusCategory as ActivityStatusCategoryKey) || keys.includes(item.statusKey);
    };

    const by = (q: MyWorkQuadrantId) => items.filter((i) => match(q, i));
    return {
      needsAttention: by('needsAttention'),
      activeWork: by('activeWork'),
      readyToStart: by('readyToStart'),
      waiting: by('waiting'),
    };
  }, [items, quadrants]);

  return (
    <div style={{ padding: '24px 32px', height: '100%', overflow: 'auto' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 900, color: '#111827' }}>My Work</div>
            <div style={{ fontSize: 13, color: '#667085', marginTop: 2 }}>
              Assigned to you across your workspaces. Customize what appears in each section.
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ActionButton text="View all" icon={Filter} color="gray" enabled onClick={() => navigate('/home/filters')} />
            <ActionButton text="Customize" icon={Settings} color="gray" enabled onClick={() => setCustomizeOpen(true)} />
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 14, fontSize: 13, color: '#667085' }}>Loading My Work…</div>
        ) : loadError ? (
          <div style={{ padding: 14, fontSize: 13, color: '#B42318' }}>{loadError}</div>
        ) : null}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
          <QuickActivitiesPanel
            title="Needs Attention"
            subtitle="Activities assigned to you that require action"
            viewAllHref="/home/filters"
            maxRows={3}
            activities={sectionItems.needsAttention}
            emptyLabel="No items right now."
          />
          <QuickActivitiesPanel
            title="Active Work"
            subtitle="Activities assigned to you currently in progress"
            viewAllHref="/home/filters"
            maxRows={3}
            activities={sectionItems.activeWork}
            emptyLabel="No items right now."
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
          <QuickActivitiesPanel
            title="Ready to Start"
            subtitle="Activities assigned to you and ready to begin"
            viewAllHref="/home/filters"
            maxRows={3}
            activities={sectionItems.readyToStart}
            emptyLabel="No items right now."
          />
          <QuickActivitiesPanel
            title="Waiting"
            subtitle="Items you requested, follow, or are waiting on"
            viewAllHref="/home/filters"
            maxRows={3}
            activities={sectionItems.waiting}
            emptyLabel="No items right now."
          />
        </div>

        <MyWorkQuickFiltersBar />
      </div>

      {customizeOpen && (
        <CustomizeDialog
          statuses={statuses}
          categories={allCategories}
          quadrants={quadrants}
          onClose={() => setCustomizeOpen(false)}
          onSave={handleSaveQuadrants}
        />
      )}
    </div>
  );
}

function CustomizeDialog({
  statuses,
  categories,
  quadrants,
  onClose,
  onSave,
}: {
  statuses: StatusMeta[];
  categories: ActivityStatusCategoryKey[];
  quadrants: Record<MyWorkQuadrantId, QuadrantPrefs>;
  onClose: () => void;
  onSave: (next: Record<MyWorkQuadrantId, QuadrantPrefs>) => void | Promise<void>;
}) {
  const [openSection, setOpenSection] = useState<MyWorkQuadrantId>('needsAttention');
  const [search, setSearch] = useState('');
  const modalRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<Record<MyWorkQuadrantId, QuadrantPrefs>>(() => ({ ...quadrants }));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!modalRef.current) return;
      if (!modalRef.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [onClose]);

  useEffect(() => {
    setDraft({ ...quadrants });
  }, [quadrants]);

  const current = draft?.[openSection] ?? {};
  const selectedKeys = current.statusKeys ?? [];
  const selectedCats = current.statusCategory ?? [];

  const available = useMemo(() => {
    const q = search.trim().toLowerCase();
    return statuses
      .filter((s) => !selectedKeys.includes(s.key))
      .filter((s) => (q ? `${s.key} ${s.name}`.toLowerCase().includes(q) : true));
  }, [statuses, search, selectedKeys]);

  const update = (next: QuadrantPrefs) => {
    setDraft({ ...draft, [openSection]: next });
  };

  const removeKey = (key: string) => {
    update({ statusCategory: selectedCats, statusKeys: selectedKeys.filter((k) => k !== key) });
  };

  const addKey = (key: string) => {
    update({ statusCategory: selectedCats, statusKeys: [...selectedKeys, key] });
    setSearch('');
  };

  const toggleCategory = (cat: ActivityStatusCategoryKey) => {
    const next = selectedCats.includes(cat) ? selectedCats.filter((c) => c !== cat) : [...selectedCats, cat];
    update({ statusCategory: next, statusKeys: selectedKeys });
  };

  return (
    <div style={modalOverlayStyle}>
      <div style={modalStyle} ref={modalRef}>
        <div style={modalHeaderStyle}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 900, color: '#111827' }}>Customize My Work</div>
            <div style={{ fontSize: 12, color: '#667085', marginTop: 2 }}>
              Choose which statuses appear in each section.
            </div>
          </div>
          <button type="button" style={iconCloseStyle} onClick={onClose} aria-label="Close customize dialog">
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: 12, padding: 12 }}>
          <div style={{ borderRight: '1px solid #EAECF0', paddingRight: 12 }}>
            <SectionButton label="Needs attention" active={openSection === 'needsAttention'} onClick={() => setOpenSection('needsAttention')} />
            <SectionButton label="Active work" active={openSection === 'activeWork'} onClick={() => setOpenSection('activeWork')} />
            <SectionButton label="Ready to start" active={openSection === 'readyToStart'} onClick={() => setOpenSection('readyToStart')} />
            <SectionButton label="Waiting" active={openSection === 'waiting'} onClick={() => setOpenSection('waiting')} />
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#111827' }}>Selected categories</div>
              <ChevronDown size={16} color="#667085" />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {categories.map((c) => {
                const active = selectedCats.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleCategory(c)}
                    style={{
                      borderRadius: 999,
                      padding: 0,
                      border: 'none',
                      background: active ? '#F2F4F7' : '#fff',
                      color: '#111827',
                      cursor: 'pointer',
                    }}
                  >
                    <StatusLabel statusName={c === 'TODO' ? 'To Do' : c.replace('_', ' ')} statusCategory={c} />
                  </button>
                );
              })}
            </div>

            <div style={{ fontSize: 13, fontWeight: 800, color: '#111827', marginBottom: 10 }}>Selected statuses</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {selectedKeys.length === 0 ? (
                <div style={{ fontSize: 13, color: '#667085' }}>No statuses selected.</div>
              ) : (
                selectedKeys.map((key) => (
                  <button
                    key={key}
                    type="button"
                    style={{
                      borderRadius: 999,
                      padding: 0,
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                      color: '#111827',
                    }}
                    onClick={() => removeKey(key)}
                    aria-label={`Remove status ${key}`}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <StatusLabel
                        statusName={statuses.find((s) => s.key === key)?.name || key}
                        statusCategory={statuses.find((s) => s.key === key)?.category}
                      />
                      <X size={12} />
                    </span>
                  </button>
                ))
              )}
            </div>

            <div style={{ fontSize: 13, fontWeight: 800, color: '#111827', marginBottom: 8 }}>Add status</div>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search statuses..."
              style={modalSearchStyle}
            />

            <div style={{ marginTop: 10, border: '1px solid #EAECF0', borderRadius: 10, overflow: 'hidden' }}>
              {available.length === 0 ? (
                <div style={{ padding: 12, fontSize: 13, color: '#667085' }}>No statuses found.</div>
              ) : (
                <div style={{ maxHeight: 5 * 40, overflowY: 'auto' }}>
                  {available.map((s) => (
                    <button key={s.key} type="button" style={modalListItemStyle} onClick={() => addKey(s.key)}>
                      <StatusLabel statusName={s.name} statusCategory={s.category} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: 12, borderTop: '1px solid #EAECF0' }}>
          <ActionButton text="Cancel" color="gray" enabled={!saving} onClick={onClose} />
          <ActionButton
            text={saving ? 'Saving…' : 'Save'}
            color="black"
            enabled={!saving}
            onClick={async () => {
              try {
                setSaving(true);
                await onSave(draft);
              } finally {
                setSaving(false);
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}

function SectionButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        width: '100%',
        textAlign: 'left',
        padding: '10px 10px',
        borderRadius: 10,
        border: '1px solid transparent',
        background: active ? '#F2F4F7' : 'transparent',
        cursor: 'pointer',
        fontWeight: 800,
        color: '#111827',
        fontSize: 13,
        marginBottom: 8,
      }}
    >
      {label}
    </button>
  );
}

const secondaryBtnStyle: React.CSSProperties = {
  background: '#fff',
  border: '1px solid #D0D5DD',
  borderRadius: 10,
  padding: '10px 12px',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  fontSize: 13,
  fontWeight: 800,
  color: '#111827',
};

const modalOverlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(17, 24, 39, 0.45)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 18,
  zIndex: 50,
};

const modalStyle: React.CSSProperties = {
  width: 'min(860px, 100%)',
  background: '#fff',
  borderRadius: 12,
  border: '1px solid #EAECF0',
  boxShadow: '0 10px 40px rgba(0,0,0,0.2)',
  overflow: 'hidden',
};

const modalHeaderStyle: React.CSSProperties = {
  padding: 14,
  borderBottom: '1px solid #EAECF0',
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: 12,
};

const iconCloseStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 10,
  border: '1px solid #EAECF0',
  background: '#fff',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const modalSearchStyle: React.CSSProperties = {
  width: '100%',
  border: '1px solid #D0D5DD',
  borderRadius: 10,
  padding: '10px 12px',
  fontSize: 13,
  outline: 'none',
};

const modalListItemStyle: React.CSSProperties = {
  width: '100%',
  textAlign: 'left',
  padding: 10,
  border: 'none',
  borderTop: '1px solid #EAECF0',
  background: '#fff',
  cursor: 'pointer',
};

