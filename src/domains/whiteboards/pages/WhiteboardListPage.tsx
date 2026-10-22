import { useEffect, useState } from 'react';
import useMediaQuery from '../../../shared/hooks/useMediaQuery';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../../shared/lib/viewportBreakpoints';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  Plus, Search, MoreHorizontal, Star, Trash2, Clock, Layers, PenLine, Presentation, Pencil, Copy,
} from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import { showToast } from '../../../shared/components/toast';
import { accentForTitle } from '../lib/whiteboard-palettes';
import { formatRelativeTime, useWhiteboardList, type WhiteboardFilterTab } from '../hooks/useWhiteboardList';

const tabs: { id: WhiteboardFilterTab; label: string }[] = [
  { id: 'all', label: 'All boards' },
  { id: 'recent', label: 'Recent' },
  { id: 'starred', label: 'Starred' },
];

type NameModalMode = 'create' | 'edit';

export default function WhiteboardListPage() {
  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);
  const { workspaceId } = useParams<{ workspaceId: string }>();
  if (isMobileShell) {
    const target = workspaceId ? `/home/whiteboards?workspaceIds=${encodeURIComponent(workspaceId)}` : '/home/whiteboards';
    return <Navigate to={target} replace />;
  }
  return <DesktopWhiteboardListPage />;
}

function DesktopWhiteboardListPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const navigate = useNavigate();
  const {
    boards, loading, error, caps, search, setSearch, activeTab, setActiveTab,
    starredCount, toggleStar, create, remove, rename, clone,
  } = useWhiteboardList(workspaceId);

  const [nameModalOpen, setNameModalOpen] = useState(false);
  const [nameModalMode, setNameModalMode] = useState<NameModalMode>('create');
  const [nameModalTargetId, setNameModalTargetId] = useState<string | null>(null);
  const [nameValue, setNameValue] = useState('');
  const [nameModalSaving, setNameModalSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  const canEdit = caps.canEditWhiteboard !== false;
  const canManage = caps.canManageWhiteboard === true;

  const openCreateModal = () => {
    setNameModalMode('create');
    setNameModalTargetId(null);
    setNameValue('');
    setNameModalOpen(true);
  };

  const openEditModal = (id: string, title: string) => {
    setNameModalMode('edit');
    setNameModalTargetId(id);
    setNameValue(title);
    setNameModalOpen(true);
    setMenuOpenId(null);
  };

  const closeNameModal = () => {
    if (nameModalSaving) return;
    setNameModalOpen(false);
    setNameModalTargetId(null);
    setNameValue('');
  };

  const handleNameModalSubmit = async () => {
    if (!nameValue.trim() || !workspaceId) return;
    setNameModalSaving(true);
    try {
      if (nameModalMode === 'create') {
        const board = await create(nameValue.trim());
        closeNameModal();
        showToast({ variant: 'green', message: 'Whiteboard created', icon: { name: 'Presentation' } });
        navigate(`/workspaces/${workspaceId}/whiteboards/${board.id}`);
      } else if (nameModalTargetId) {
        await rename(nameModalTargetId, nameValue.trim());
        closeNameModal();
        showToast({ variant: 'blue', message: 'Whiteboard renamed', icon: { name: 'Presentation' } });
      }
    } catch (e) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Save failed' });
    } finally {
      setNameModalSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await remove(deleteTarget.id);
      showToast({ variant: 'yellow', message: 'Whiteboard archived', icon: { name: 'Archive' } });
      setDeleteTarget(null);
    } catch (e) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Delete failed' });
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleStar = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await toggleStar(id);
    } catch (err) {
      showToast({ variant: 'red', message: err instanceof Error ? err.message : 'Failed to update star' });
    }
  };

  const handleClone = async (id: string) => {
    if (!workspaceId) return;
    setMenuOpenId(null);
    try {
      const board = await clone(id);
      showToast({ variant: 'green', message: 'Whiteboard cloned', icon: { name: 'Presentation' } });
      navigate(`/workspaces/${workspaceId}/whiteboards/${board.id}`);
    } catch (e) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Clone failed' });
    }
  };

  useEffect(() => {
    if (!menuOpenId) return;
    const close = () => setMenuOpenId(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [menuOpenId]);

  if (caps.canViewWhiteboard === false) {
    return (
      <div style={{ padding: 32, color: '#667085', fontSize: 14 }}>
        You do not have permission to view whiteboards in this workspace.
      </div>
    );
  }

  const showCardMenu = canEdit || canManage;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#FFFFFF' }}>
      <div style={{ borderBottom: '1px solid #EAECF0', padding: '32px 32px 0' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24 }}>
          <div>
            <h1 style={{ fontSize: 24, fontWeight: 700, color: '#101828', margin: 0 }}>Whiteboards</h1>
            <p style={{ fontSize: 14, color: '#667085', margin: '4px 0 0' }}>
              Visual collaboration boards for your team
            </p>
          </div>
          {canEdit ? (
            <ActionButton text="New Whiteboard" icon={Plus} color="black" onClick={openCreateModal} />
          ) : null}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex' }}>
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '10px 16px',
                  fontSize: 14,
                  fontWeight: 500,
                  border: 'none',
                  borderBottom: activeTab === tab.id ? '2px solid #111827' : '2px solid transparent',
                  background: 'transparent',
                  color: activeTab === tab.id ? '#111827' : '#667085',
                  cursor: 'pointer',
                  marginBottom: -1,
                }}
              >
                {tab.label}
                {tab.id === 'starred' && starredCount > 0 ? (
                  <span style={{
                    marginLeft: 8, fontSize: 11, padding: '1px 6px', borderRadius: 999,
                    background: '#F2F4F7', color: '#344054',
                  }}>
                    {starredCount}
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          <div style={{ position: 'relative', width: 256 }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#98A2B3' }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search whiteboards…"
              style={{
                width: '100%', height: 32, paddingLeft: 36, paddingRight: 12,
                fontSize: 13, border: '1px solid #D0D5DD', borderRadius: 8, outline: 'none',
              }}
            />
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: 32 }}>
        {loading ? (
          <p style={{ color: '#667085', fontSize: 14 }}>Loading whiteboards…</p>
        ) : error ? (
          <p style={{ color: '#B42318', fontSize: 14 }} role="alert">{error}</p>
        ) : boards.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 256, textAlign: 'center' }}>
            <Layers size={48} style={{ color: '#D0D5DD', marginBottom: 16 }} />
            <p style={{ color: '#667085', fontSize: 14, margin: 0 }}>
              {search ? 'No whiteboards match your search' : 'No whiteboards yet'}
            </p>
            {!search && canEdit ? (
              <div style={{ marginTop: 16 }}>
                <ActionButton text="Create your first whiteboard" icon={Plus} color="black" onClick={openCreateModal} />
              </div>
            ) : null}
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
            gap: 20,
            overflow: 'visible',
          }}>
            {canEdit ? (
              <button
                type="button"
                onClick={openCreateModal}
                style={{
                  height: 208, borderRadius: 12, border: '2px dashed #D0D5DD', background: 'transparent',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  gap: 12, color: '#667085', cursor: 'pointer',
                }}
              >
                <div style={{
                  width: 48, height: 48, borderRadius: '50%', border: '2px dashed currentColor',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Plus size={20} />
                </div>
                <span style={{ fontSize: 14, fontWeight: 500 }}>New Whiteboard</span>
              </button>
            ) : null}

            {boards.map((board) => {
              const accent = accentForTitle(board.title);
              const isMenuOpen = menuOpenId === board.id;
              return (
                <div
                  key={board.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/workspaces/${workspaceId}/whiteboards/${board.id}`)}
                  onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/workspaces/${workspaceId}/whiteboards/${board.id}`); }}
                  style={{
                    height: 208, borderRadius: 12, border: '1px solid #EAECF0', background: '#FFFFFF',
                    cursor: 'pointer', display: 'flex', flexDirection: 'column',
                    overflow: isMenuOpen ? 'visible' : 'hidden',
                    position: 'relative',
                    zIndex: isMenuOpen ? 20 : undefined,
                  }}
                >
                  <div style={{
                    height: 112, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: accent.iconBg, position: 'relative',
                    overflow: isMenuOpen ? 'visible' : 'hidden',
                  }}>
                    <div style={{
                      position: 'absolute', inset: 0, opacity: 0.2,
                      backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1px)',
                      backgroundSize: '18px 18px', color: accent.iconColor,
                    }} />
                    <div style={{
                      width: 56, height: 56, borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: accent.iconColor + '22', border: `1.5px solid ${accent.iconColor}44`, position: 'relative', zIndex: 1,
                    }}>
                      <Presentation size={28} style={{ color: accent.iconColor }} />
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleToggleStar(board.id, e)}
                      style={{
                        position: 'absolute', top: 10, right: showCardMenu ? 44 : 10, width: 28, height: 28, borderRadius: '50%',
                        border: 'none', background: 'rgba(255,255,255,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                      }}
                    >
                      <Star size={14} fill={board.starred ? '#FBBF24' : 'none'} color={board.starred ? '#FBBF24' : '#6B7280'} />
                    </button>

                    {showCardMenu ? (
                      <div style={{ position: 'absolute', top: 10, right: 10 }}>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setMenuOpenId(isMenuOpen ? null : board.id); }}
                          style={{
                            width: 28, height: 28, borderRadius: '50%', border: 'none',
                            background: 'rgba(255,255,255,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                          }}
                        >
                          <MoreHorizontal size={14} color="#6B7280" />
                        </button>
                        {isMenuOpen ? (
                          <div
                            style={{
                              position: 'absolute', top: 32, right: 0,
                              background: '#FFFFFF', border: '1px solid #EAECF0',
                              borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.1)', minWidth: 140, zIndex: 200,
                            }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            {canEdit ? (
                              <button
                                type="button"
                                onClick={() => openEditModal(board.id, board.title)}
                                style={{
                                  width: '100%', padding: '8px 12px', border: 'none', background: 'transparent',
                                  display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#344054', cursor: 'pointer',
                                }}
                              >
                                <Pencil size={14} /> Edit
                              </button>
                            ) : null}
                            {canEdit ? (
                              <button
                                type="button"
                                onClick={() => void handleClone(board.id)}
                                style={{
                                  width: '100%', padding: '8px 12px', border: 'none', background: 'transparent',
                                  display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#344054', cursor: 'pointer',
                                }}
                              >
                                <Copy size={14} /> Clone
                              </button>
                            ) : null}
                            {canManage ? (
                              <button
                                type="button"
                                onClick={() => { setDeleteTarget({ id: board.id, title: board.title }); setMenuOpenId(null); }}
                                style={{
                                  width: '100%', padding: '8px 12px', border: 'none', background: 'transparent',
                                  display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#B42318', cursor: 'pointer',
                                }}
                              >
                                <Trash2 size={14} /> Archive
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  <div style={{ flex: 1, padding: '12px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                        <h3 style={{ fontSize: 14, fontWeight: 600, color: '#101828', margin: 0, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {board.title}
                        </h3>
                        {board.starred ? <Star size={12} fill="#FBBF24" color="#FBBF24" style={{ flexShrink: 0, marginTop: 2 }} /> : null}
                      </div>
                      <p style={{ fontSize: 12, color: '#667085', margin: '2px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {board.description || 'No description'}
                      </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
                      <Clock size={12} color="#98A2B3" />
                      <span style={{ fontSize: 12, color: '#667085' }}>{formatRelativeTime(board.updatedAt)}</span>
                      <span style={{ fontSize: 12, color: '#667085', marginLeft: 'auto' }}>{board.elementCount} elements</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {nameModalOpen ? (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100,
        }} onClick={closeNameModal}>
          <div style={{ background: '#FFFFFF', borderRadius: 12, padding: 24, width: 360, maxWidth: '90vw' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: 16, fontWeight: 600, margin: '0 0 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <PenLine size={16} /> {nameModalMode === 'create' ? 'New Whiteboard' : 'Edit whiteboard'}
            </h2>
            <input
              autoFocus
              value={nameValue}
              onChange={(e) => setNameValue(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void handleNameModalSubmit(); }}
              placeholder="Whiteboard name"
              style={{
                width: '100%', padding: '10px 12px', fontSize: 14, border: '1px solid #D0D5DD',
                borderRadius: 8, outline: 'none', boxSizing: 'border-box',
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
              <ActionButton text="Cancel" color="gray" onClick={closeNameModal} enabled={!nameModalSaving} />
              <ActionButton
                text={nameModalSaving ? 'Saving…' : nameModalMode === 'create' ? 'Create' : 'Save'}
                icon={nameModalMode === 'create' ? Plus : Pencil}
                color="black"
                onClick={() => void handleNameModalSubmit()}
                enabled={!nameModalSaving && !!nameValue.trim()}
              />
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDeleteModal
        isOpen={!!deleteTarget}
        title="Archive whiteboard?"
        message="This whiteboard will move to the workspace Archive."
        itemLabel={deleteTarget?.title ?? ''}
        requireTypedConfirm={false}
        confirmButtonLabel="Archive"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
