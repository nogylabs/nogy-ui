import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ChevronRight, Loader2, Minus, Plus } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import ConfigurationEditorModal from '../../../shared/components/settings/ConfigurationEditorModal';
import InlineEditableText from '../../../shared/components/settings/InlineEditableText';
import LevelBasedHierarchyEditor, { LevelData } from '../../../shared/components/LevelBasedHierarchyEditor';
import { showNotice, showConfirm } from '../../../shared/components/notice';
import FlowStatusRemapStep, {
  allOrphansMapped,
  type FlowStatusRemap,
  type FlowStatusRemapOrphan,
} from '../../activity-flows/components/FlowStatusRemapStep';
import TypeSchemeTypeRemapStep, {
  allTypesMapped,
  type TypeImpactRemoved,
  type TypeRemap,
} from './TypeSchemeTypeRemapStep';
import TypeSchemeFlowMapStep, { allFlowsMapped } from './TypeSchemeFlowMapStep';
import TypeSchemeScreenMapStep, { allScreensMapped } from './TypeSchemeScreenMapStep';

const base = (window as any)._env_?.REACT_APP_API_BASE_URL;

type ActivityType = {
  id: string;
  key: string;
  name: string;
  icon?: string;
  color?: string;
};

type Props = {
  isOpen: boolean;
  schemeId?: string | null;
  workspaceId?: string;
  readOnly?: boolean;
  banner?: ReactNode;
  onClose: () => void;
  onSaved: () => void;
};

type Step = 'edit' | 'type-remap' | 'status-remap' | 'flow-map' | 'flow-status-remap' | 'screen-map';

const renderIcon = (iconName?: string, size = 18, color?: string) => {
  if (!iconName) return <span style={{ fontSize: size }}>📋</span>;
  const IconComponent = (LucideIcons as any)[iconName];
  if (!IconComponent) return <span style={{ fontSize: size }}>📋</span>;
  return <IconComponent size={size} color={color || 'currentColor'} />;
};

export default function TypeSchemeEditorModal({
  isOpen,
  schemeId,
  workspaceId,
  readOnly = false,
  banner,
  onClose,
  onSaved,
}: Props) {
  const isEditMode = Boolean(schemeId);
  const withWorkspace = <T extends Record<string, unknown>>(payload: T): T & { workspaceId?: string } =>
    workspaceId ? { ...payload, workspaceId } : payload;
  const [step, setStep] = useState<Step>('edit');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [maxLevels, setMaxLevels] = useState(4);
  const [availableTypes, setAvailableTypes] = useState<ActivityType[]>([]);
  const [levels, setLevels] = useState<LevelData[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progressLabel, setProgressLabel] = useState<string | null>(null);
  const [removedTypes, setRemovedTypes] = useState<TypeImpactRemoved[]>([]);
  const [typeRemaps, setTypeRemaps] = useState<TypeRemap[]>([]);
  const [statusOrphans, setStatusOrphans] = useState<FlowStatusRemapOrphan[]>([]);
  const [statusRemaps, setStatusRemaps] = useState<FlowStatusRemap[]>([]);
  const [flows, setFlows] = useState<
    Array<{
      id: string;
      name: string;
      version: number;
      latestPublishedVersionNumber?: number;
      usageCount?: number;
      _count?: { assignments?: number };
    }>
  >([]);
  const [screens, setScreens] = useState<
    Array<{
      id: string;
      name: string;
      fields?: Array<{
        required?: boolean;
        field?: { id: string; name: string; type?: string; isSystem?: boolean };
      }>;
    }>
  >([]);
  const [initialTypeIds, setInitialTypeIds] = useState<Set<string>>(new Set());
  const [flowMaps, setFlowMaps] = useState<Array<{ activityTypeId: string; flowId: string }>>([]);
  const [screenMaps, setScreenMaps] = useState<Array<{ activityTypeId: string; screenId: string }>>([]);
  const [flowStatusOrphans, setFlowStatusOrphans] = useState<FlowStatusRemapOrphan[]>([]);
  const [flowStatusRemaps, setFlowStatusRemaps] = useState<FlowStatusRemap[]>([]);
  const [flowAssignmentByTypeId, setFlowAssignmentByTypeId] = useState<Record<string, string>>({});

  const authHeaders = (): HeadersInit => {
    const token = localStorage.getItem('token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  useEffect(() => {
    if (!isOpen) return;
    setStep('edit');
    setRemovedTypes([]);
    setTypeRemaps([]);
    setStatusOrphans([]);
    setStatusRemaps([]);
    setFlowMaps([]);
    setScreenMaps([]);
    setFlowStatusOrphans([]);
    setFlowStatusRemaps([]);
    setFlowAssignmentByTypeId({});
    setInitialTypeIds(new Set());
    setProgressLabel(null);
    setName('');
    setDescription('');
    setMaxLevels(4);
    setLevels([]);
    const controller = new AbortController();
    void bootstrap(controller.signal);
    return () => controller.abort();
  }, [isOpen, schemeId, workspaceId]);

  const bootstrap = async (signal: AbortSignal) => {
    setLoading(true);
    try {
      await Promise.all([fetchTypes(signal), fetchFlows(signal), fetchScreens(signal), fetchFlowAssignments(signal)]);
      if (schemeId && !signal.aborted) await fetchScheme(schemeId, signal);
    } catch (error) {
      if (!signal.aborted) showNotice({ variant: 'warning', message: error instanceof Error ? error.message : 'Failed to load scheme' });
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  };

  const fetchFlowAssignments = async (signal: AbortSignal) => {
    try {
      if (workspaceId) {
        const res = await fetch(`${base}/api/workspaces/${workspaceId}/schemes`, {
          signal,
          credentials: 'include',
          headers: authHeaders(),
        });
        if (!res.ok) return;
        const data = await res.json();
        const assignments = data?.activityFlowSchema?.assignments || [];
        const map: Record<string, string> = {};
        for (const a of assignments) {
          const typeId = a.activityTypeId || a.activityType?.id;
          const flowId = a.flowId || a.flow?.id || a.activityFlow?.id;
          if (typeId && flowId) map[typeId] = flowId;
        }
        if (signal.aborted) return;
        setFlowAssignmentByTypeId(map);
        return;
      }
      // System context: load first flow schema matching this type scheme when editing
      const res = await fetch(`${base}/api/workspace-settings/activity-flow-schemas`, {
        signal,
        credentials: 'include',
        headers: authHeaders(),
      });
      if (!res.ok) return;
      const schemas = await res.json();
      const list = Array.isArray(schemas) ? schemas : [];
      const match = schemeId
        ? list.find((s: any) => s.activityTypeSchemeId === schemeId)
        : null;
      const schema = match || list[0];
      if (!schema?.id) return;
      const detailRes = await fetch(`${base}/api/workspace-settings/activity-flow-schemas/${schema.id}`, {
        signal,
        credentials: 'include',
        headers: authHeaders(),
      });
      if (!detailRes.ok) return;
      const detail = await detailRes.json();
      const map: Record<string, string> = {};
      for (const a of detail.assignments || []) {
        const typeId = a.activityTypeId || a.activityType?.id;
        const flowId = a.flowId || a.flow?.id || a.activityFlow?.id;
        if (typeId && flowId) map[typeId] = flowId;
      }
      if (signal.aborted) return;
      setFlowAssignmentByTypeId(map);
    } catch {
      /* ignore */
    }
  };

  const fetchTypes = async (signal: AbortSignal) => {
    const res = await fetch(`${base}/api/workspace-settings/activity-types`, {
      signal,
      credentials: 'include',
      headers: authHeaders(),
    });
    const types = await res.json();
    if (signal.aborted) return;
    setAvailableTypes(Array.isArray(types) ? types : []);
  };

  const fetchFlows = async (signal: AbortSignal) => {
    const res = await fetch(`${base}/api/workspace-settings/activity-flows`, {
      signal,
      credentials: 'include',
      headers: authHeaders(),
    });
    const data = await res.json();
    if (signal.aborted) return;
    setFlows(
      (Array.isArray(data) ? data : [])
        .filter((f: any) => (f.latestPublishedVersionNumber || 0) > 0)
        .map((f: any) => ({
          id: f.id,
          name: f.name,
          version: f.latestPublishedVersionNumber || 1,
          latestPublishedVersionNumber: f.latestPublishedVersionNumber || 1,
          usageCount: f.usageCount ?? f._count?.assignments ?? 0,
          _count: f._count,
        }))
    );
  };

  const fetchScreens = async (signal: AbortSignal) => {
    const res = await fetch(`${base}/api/workspace-settings/screens?screenType=STANDARD`, {
      signal,
      credentials: 'include',
      headers: authHeaders(),
    });
    const data = await res.json();
    if (signal.aborted) return;
    setScreens(Array.isArray(data) ? data : []);
  };

  const fetchScheme = async (id: string, signal: AbortSignal) => {
    const res = await fetch(`${base}/api/workspace-settings/activity-schemes/${id}`, {
      signal,
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) throw new Error('Failed to load scheme');
    const scheme = await res.json();
    if (signal.aborted) return;
    setName(scheme.name || '');
    setDescription(scheme.description || '');
    setMaxLevels(scheme.maxLevels || 4);
    const nextLevels = (scheme.levels || []).map((l: any) => ({
      level: l.level,
      types: (l.assignments || []).map((a: any) => ({
        id: a.id,
        typeId: a.typeId,
        name: a.type?.name,
        icon: a.type?.icon,
        color: a.type?.color,
      })),
    }));
    setLevels(nextLevels);
    setInitialTypeIds(
      new Set(nextLevels.flatMap((l: { types: Array<{ typeId: string }> }) => l.types.map((t) => t.typeId)))
    );
  };

  const levelsPayload = useMemo(
    () =>
      levels
        .filter((l) => l.types.length > 0)
        .map((l) => ({
          level: l.level,
          typeIds: l.types.map((t) => t.typeId),
        })),
    [levels]
  );

  const canSaveEdit =
    Boolean(name.trim()) && levelsPayload.length > 0 && levelsPayload.some((l) => l.typeIds.length > 0);

  const draftTypeIds = useMemo(
    () => new Set(levels.flatMap((l) => l.types.map((t) => t.typeId))),
    [levels]
  );

  const addedActivityTypes = useMemo(() => {
    if (!isEditMode) return [] as ActivityType[];
    const added: ActivityType[] = [];
    for (const id of draftTypeIds) {
      if (initialTypeIds.has(id)) continue;
      const fromAvailable = availableTypes.find((t) => t.id === id);
      const fromLevels = levels.flatMap((l) => l.types).find((t) => t.typeId === id);
      added.push({
        id,
        key: fromAvailable?.key || id,
        name: fromAvailable?.name || fromLevels?.name || id,
        icon: fromAvailable?.icon || fromLevels?.icon,
        color: fromAvailable?.color || fromLevels?.color,
      });
    }
    return added;
  }, [isEditMode, draftTypeIds, initialTypeIds, availableTypes, levels]);

  const needsAddedTypeMaps = isEditMode && addedActivityTypes.length > 0;

  const addedTypesForMaps = useMemo(
    () =>
      addedActivityTypes.map((t) => ({
        id: t.id,
        key: t.key,
        name: t.name,
        icon: t.icon || '',
        color: t.color || '#6C8EBF',
      })),
    [addedActivityTypes]
  );

  /** Types chosen as remap targets on type-remap — exclude from "Map new types to activity flows". */
  const remappedTargetTypeIds = useMemo(
    () => new Set(typeRemaps.map((r) => r.toTypeId).filter(Boolean)),
    [typeRemaps]
  );

  const addedTypesForFlowMap = useMemo(
    () => addedTypesForMaps.filter((t) => !remappedTargetTypeIds.has(t.id)),
    [addedTypesForMaps, remappedTargetTypeIds]
  );

  const needsFlowMapStep = addedTypesForFlowMap.length > 0;

  const mergeFlowAssignments = (
    remaps: TypeRemap[],
    maps: Array<{ activityTypeId: string; flowId: string }>,
    assignmentFallback: Record<string, string> = flowAssignmentByTypeId
  ) => {
    const byType = new Map<string, string>();
    for (const r of remaps) {
      if (!r.toTypeId) continue;
      const flowId = r.flowId || assignmentFallback[r.toTypeId];
      if (flowId) byType.set(r.toTypeId, flowId);
    }
    for (const m of maps) {
      if (m.activityTypeId && m.flowId) byType.set(m.activityTypeId, m.flowId);
    }
    return Array.from(byType.entries()).map(([activityTypeId, flowId]) => ({
      activityTypeId,
      flowId,
    }));
  };

  // Debounced impact for Next vs Save
  useEffect(() => {
    if (!isOpen || !isEditMode || !schemeId || step !== 'edit') return;
    if (!canSaveEdit) {
      setRemovedTypes([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`${base}/api/workspace-settings/activity-schemes/${schemeId}/impact-preview`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify(withWorkspace({ levels: levelsPayload })),
        });
        if (!res.ok || cancelled) return;
        const preview = await res.json();
        if (cancelled) return;
        if (preview.requiresTypeRemap && Array.isArray(preview.removedTypes)) {
          setRemovedTypes(preview.removedTypes);
        } else {
          setRemovedTypes([]);
        }
      } catch {
        /* ignore */
      }
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, isEditMode, schemeId, step, levelsPayload, canSaveEdit]);

  const adjustMaxLevels = async (delta: number) => {
    const newMax = maxLevels + delta;
    if (newMax < 1 || newMax > 5) return;
    const hasTypesInHigherLevels = levels.some((l) => l.level >= newMax && l.types.length > 0);
    if (delta < 0 && hasTypesInHigherLevels) {
      const ok = await showConfirm({
        variant: 'danger',
        title: 'Remove higher levels?',
        message: `This will remove types from Level ${newMax} and above. Continue?`,
        confirmLabel: 'Continue',
      });
      if (!ok) return;
      setLevels(levels.filter((l) => l.level < newMax));
    }
    setMaxLevels(newMax);
  };

  const handleAddType = (type: ActivityType) => {
    const newLevels = [...levels];
    let level0 = newLevels.find((l) => l.level === 0);
    if (!level0) {
      level0 = { level: 0, types: [] };
      newLevels.push(level0);
    }
    level0.types.push({
      id: `temp-${Date.now()}-${Math.random()}`,
      typeId: type.id,
      name: type.name,
      icon: type.icon,
      color: type.color,
    });
    setLevels(newLevels);
  };

  const handleRemoveType = (typeId: string) => {
    setLevels(
      levels
        .map((l) => ({ ...l, types: l.types.filter((t) => t.typeId !== typeId) }))
        .filter((l) => l.types.length > 0)
    );
  };

  const persistMeta = async (id: string) => {
    await fetch(`${base}/api/workspace-settings/activity-schemes/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(
        withWorkspace({
          name: name.trim(),
          description: description.trim() || null,
          maxLevels,
        })
      ),
    });
  };

  const persistLevels = async (
    id: string,
    remaps: TypeRemap[],
    statusMaps: FlowStatusRemap[],
    nextFlowMaps: Array<{ activityTypeId: string; flowId: string }>,
    nextScreenMaps: Array<{ activityTypeId: string; screenId: string }>,
    nextFlowStatusMaps: FlowStatusRemap[]
  ) => {
    const res = await fetch(`${base}/api/workspace-settings/activity-schemes/${id}/levels`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(
        withWorkspace({
          levels: levelsPayload,
          ...(remaps.length ? { typeRemaps: remaps } : {}),
          ...(statusMaps.length ? { statusRemaps: statusMaps } : {}),
          ...(nextFlowMaps.length ? { flowAssignments: nextFlowMaps } : {}),
          ...(nextScreenMaps.length ? { screenAssignments: nextScreenMaps } : {}),
          ...(nextFlowStatusMaps.length ? { flowStatusRemaps: nextFlowStatusMaps } : {}),
        })
      ),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || data.error || 'Failed to save levels');
    }
  };

  const activityCountLabel = (maps: FlowStatusRemap[], orphans: FlowStatusRemapOrphan[]) => {
    const n = orphans.reduce((sum, o) => {
      const mapped = maps.some(
        (m) => m.activityTypeId === o.activityTypeId && m.fromStatusId === o.currentStatusId
      );
      return mapped ? sum + (o.activityCount || 0) : sum;
    }, 0);
    return n > 0 ? ` (${n} activities)` : '';
  };

  const estimateRemapTotal = (
    remaps: TypeRemap[],
    statusMaps: FlowStatusRemap[],
    nextFlowStatusMaps: FlowStatusRemap[]
  ) => {
    const typeTotal = remaps.reduce((sum, r) => {
      const row = removedTypes.find((t) => t.activityTypeId === r.fromTypeId);
      return sum + (row?.activityCount || 0);
    }, 0);
    const statusTotal = statusOrphans.reduce((sum, o) => {
      const mapped = statusMaps.some(
        (m) => m.activityTypeId === o.activityTypeId && m.fromStatusId === o.currentStatusId
      );
      return mapped ? sum + (o.activityCount || 0) : sum;
    }, 0);
    const flowStatusTotal = flowStatusOrphans.reduce((sum, o) => {
      const mapped = nextFlowStatusMaps.some(
        (m) => m.activityTypeId === o.activityTypeId && m.fromStatusId === o.currentStatusId
      );
      return mapped ? sum + (o.activityCount || 0) : sum;
    }, 0);
    return typeTotal + statusTotal + flowStatusTotal;
  };

  const REMAP_BATCH_SIZE = 200;

  const applyRemapBatches = async (
    id: string,
    remaps: TypeRemap[],
    statusMaps: FlowStatusRemap[],
    nextFlowStatusMaps: FlowStatusRemap[]
  ) => {
    const hasRemaps = remaps.length > 0 || statusMaps.length > 0 || nextFlowStatusMaps.length > 0;
    if (!hasRemaps) return;

    const totalEstimate = Math.max(1, estimateRemapTotal(remaps, statusMaps, nextFlowStatusMaps));
    let done = 0;
    let guard = 0;
    const maxLoops = Math.ceil(totalEstimate / REMAP_BATCH_SIZE) + 50;

    while (guard < maxLoops) {
      guard += 1;
      const pct = Math.min(99, Math.round((done / totalEstimate) * 100));
      setProgressLabel(`Remapping… ${done}/${totalEstimate} (${pct}%)`);

      const res = await fetch(`${base}/api/workspace-settings/activity-schemes/${id}/remap-batch`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(
          withWorkspace({
            batchSize: REMAP_BATCH_SIZE,
            ...(remaps.length ? { typeRemaps: remaps } : {}),
            ...(statusMaps.length ? { statusRemaps: statusMaps } : {}),
            ...(nextFlowStatusMaps.length ? { flowStatusRemaps: nextFlowStatusMaps } : {}),
          })
        ),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || data.error || 'Failed to apply remaps');
      }
      const data = await res.json();
      const remapped = typeof data.remapped === 'number' ? data.remapped : 0;
      const remaining = typeof data.remaining === 'number' ? data.remaining : 0;
      done += remapped;
      const displayDone = Math.min(totalEstimate, done);
      const displayPct =
        remaining === 0 ? 100 : Math.min(99, Math.round((displayDone / totalEstimate) * 100));
      setProgressLabel(`Remapping… ${displayDone}/${totalEstimate} (${displayPct}%)`);

      if (data.done || remaining === 0) break;
      if (remapped === 0) {
        throw new Error('Remap batch made no progress; aborting to avoid a loop');
      }
    }
  };

  const persistAll = async (
    remaps: TypeRemap[],
    statusMaps: FlowStatusRemap[],
    nextFlowMaps: Array<{ activityTypeId: string; flowId: string }> = flowMaps,
    nextScreenMaps: Array<{ activityTypeId: string; screenId: string }> = screenMaps,
    nextFlowStatusMaps: FlowStatusRemap[] = flowStatusRemaps
  ) => {
    setSaving(true);
    setProgressLabel('Saving scheme…');
    try {
      let id = schemeId || '';
      if (!isEditMode) {
        setProgressLabel('Creating scheme…');
        const res = await fetch(`${base}/api/workspace-settings/activity-schemes`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim() || null,
            maxLevels,
            isDefault: false,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.message || 'Failed to create scheme');
        }
        const data = await res.json();
        id = data.scheme?.id;
        if (!id) throw new Error('Scheme id missing after create');
      } else {
        setProgressLabel('Updating scheme…');
        await persistMeta(id);
      }

      if (remaps.length || statusMaps.length || nextFlowStatusMaps.length) {
        if (statusMaps.length) {
          setProgressLabel(
            `Preparing type status remaps${activityCountLabel(statusMaps, statusOrphans)}…`
          );
        }
        if (nextFlowStatusMaps.length) {
          setProgressLabel(
            `Preparing flow status remaps${activityCountLabel(nextFlowStatusMaps, flowStatusOrphans)}…`
          );
        }
        await applyRemapBatches(id, remaps, statusMaps, nextFlowStatusMaps);
      }

      const mergedFlowMaps = mergeFlowAssignments(remaps, nextFlowMaps);
      if (mergedFlowMaps.length || nextScreenMaps.length) {
        setProgressLabel('Saving flow & screen scheme mappings…');
      }
      setProgressLabel('Saving hierarchy…');
      // Remaps already applied via remap-batch; levels PUT keeps structure + assignments only.
      // Merge type-remap flowIds so remap targets skipped on flow-map still get assignments.
      await persistLevels(id, [], [], mergedFlowMaps, nextScreenMaps, []);
      setProgressLabel('Done');
      onSaved();
      onClose();
    } catch (error: any) {
      showNotice({ variant: 'warning', message: error.message || 'Failed to save scheme' });
    } finally {
      setSaving(false);
      setProgressLabel(null);
    }
  };

  const goToScreenMapOrSave = async (
    remaps: TypeRemap[],
    statusMaps: FlowStatusRemap[],
    nextFlowMaps: Array<{ activityTypeId: string; flowId: string }> = flowMaps,
    nextFlowStatusMaps: FlowStatusRemap[] = flowStatusRemaps
  ) => {
    if (needsAddedTypeMaps) {
      setStep('screen-map');
      setSaving(false);
      setProgressLabel(null);
      return;
    }
    await persistAll(remaps, statusMaps, nextFlowMaps, screenMaps, nextFlowStatusMaps);
  };

  const goToFlowStatusRemapOrScreenMap = async (
    remaps: TypeRemap[] = typeRemaps,
    statusMaps: FlowStatusRemap[] = statusRemaps,
    nextFlowMaps: Array<{ activityTypeId: string; flowId: string }> = flowMaps
  ) => {
    if (!schemeId || nextFlowMaps.length === 0) {
      await goToScreenMapOrSave(remaps, statusMaps, nextFlowMaps, []);
      return;
    }
    setSaving(true);
    setProgressLabel('Checking flow status impact…');
    try {
      const res = await fetch(`${base}/api/workspace-settings/activity-schemes/${schemeId}/impact-preview`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(
          withWorkspace({
            levels: levelsPayload,
            typeRemaps: remaps,
            flowAssignments: nextFlowMaps,
          })
        ),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to preview flow status impact');
      }
      const preview = await res.json();
      if (
        preview.requiresFlowStatusRemap &&
        Array.isArray(preview.flowStatusOrphans) &&
        preview.flowStatusOrphans.length
      ) {
        setFlowStatusOrphans(preview.flowStatusOrphans);
        setFlowStatusRemaps(
          preview.flowStatusOrphans
            .filter((o: FlowStatusRemapOrphan) => o.suggestedTargetStatusId)
            .map((o: FlowStatusRemapOrphan) => ({
              activityTypeId: o.activityTypeId,
              fromStatusId: o.currentStatusId,
              toStatusId: o.suggestedTargetStatusId as string,
            }))
        );
        setStep('flow-status-remap');
        setSaving(false);
        setProgressLabel(null);
        return;
      }
      setFlowStatusOrphans([]);
      setFlowStatusRemaps([]);
      await goToScreenMapOrSave(remaps, statusMaps, nextFlowMaps, []);
    } catch (error: any) {
      showNotice({ variant: 'warning', message: error.message || 'Failed to check flow status impact' });
      setSaving(false);
      setProgressLabel(null);
    }
  };

  /** After type/status remaps: flow-map only for added types not used as remap targets. */
  const goToFlowMapOrContinue = async (
    remaps: TypeRemap[],
    statusMaps: FlowStatusRemap[] = statusRemaps
  ) => {
    const merged = mergeFlowAssignments(remaps, flowMaps);
    setFlowMaps(merged);
    const remappedTargets = new Set(remaps.map((r) => r.toTypeId).filter(Boolean));
    const stillNeedFlow = addedTypesForMaps.filter((t) => !remappedTargets.has(t.id));
    if (stillNeedFlow.length > 0) {
      setStep('flow-map');
      setSaving(false);
      setProgressLabel(null);
      return;
    }
    await goToFlowStatusRemapOrScreenMap(remaps, statusMaps, merged);
  };

  const goToStatusRemapOrContinue = async (remaps: TypeRemap[]) => {
    if (!schemeId) {
      await persistAll([], []);
      return;
    }
    setSaving(true);
    setProgressLabel('Checking status impact…');
    try {
      const res = await fetch(`${base}/api/workspace-settings/activity-schemes/${schemeId}/impact-preview`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(withWorkspace({ levels: levelsPayload, typeRemaps: remaps })),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to preview status impact');
      }
      const preview = await res.json();
      if (preview.requiresStatusRemap && Array.isArray(preview.statusOrphans) && preview.statusOrphans.length) {
        setStatusOrphans(preview.statusOrphans);
        setStatusRemaps(
          preview.statusOrphans
            .filter((o: FlowStatusRemapOrphan) => o.suggestedTargetStatusId)
            .map((o: FlowStatusRemapOrphan) => ({
              activityTypeId: o.activityTypeId,
              fromStatusId: o.currentStatusId,
              toStatusId: o.suggestedTargetStatusId as string,
            }))
        );
        setStep('status-remap');
        setSaving(false);
        setProgressLabel(null);
        return;
      }
      await goToFlowMapOrContinue(remaps, []);
    } catch (error: any) {
      showNotice({ variant: 'warning', message: error.message || 'Failed to check status impact' });
      setSaving(false);
      setProgressLabel(null);
    }
  };

  const handleBack = () => {
    if (step === 'screen-map') {
      setStep(
        flowStatusOrphans.length > 0
          ? 'flow-status-remap'
          : needsFlowMapStep
            ? 'flow-map'
            : statusOrphans.length > 0
              ? 'status-remap'
              : removedTypes.length > 0
                ? 'type-remap'
                : 'edit'
      );
      return;
    }
    if (step === 'flow-status-remap') {
      setStep(
        needsFlowMapStep
          ? 'flow-map'
          : statusOrphans.length > 0
            ? 'status-remap'
            : removedTypes.length > 0
              ? 'type-remap'
              : 'edit'
      );
      return;
    }
    if (step === 'flow-map') {
      setStep(
        statusOrphans.length > 0
          ? 'status-remap'
          : removedTypes.length > 0
            ? 'type-remap'
            : 'edit'
      );
      return;
    }
    if (step === 'status-remap') {
      setStep(removedTypes.length > 0 ? 'type-remap' : 'edit');
      return;
    }
    if (step === 'type-remap') {
      setStep('edit');
    }
  };

  const handlePrimary = async () => {
    if (step === 'screen-map') {
      if (!allScreensMapped(addedTypesForMaps, screenMaps)) {
        showNotice({ variant: 'warning', message: 'Select a screen for every new type' });
        return;
      }
      await persistAll(typeRemaps, statusRemaps, flowMaps, screenMaps, flowStatusRemaps);
      return;
    }

    if (step === 'flow-status-remap') {
      if (!allOrphansMapped(flowStatusOrphans, flowStatusRemaps)) {
        showNotice({ variant: 'warning', message: 'Select a target status for every row' });
        return;
      }
      await goToScreenMapOrSave(typeRemaps, statusRemaps, flowMaps, flowStatusRemaps);
      return;
    }

    if (step === 'status-remap') {
      if (!allOrphansMapped(statusOrphans, statusRemaps)) {
        showNotice({ variant: 'warning', message: 'Select a target status for every row' });
        return;
      }
      await goToFlowMapOrContinue(typeRemaps, statusRemaps);
      return;
    }

    if (step === 'flow-map') {
      if (!allFlowsMapped(addedTypesForFlowMap, flowMaps)) {
        showNotice({ variant: 'warning', message: 'Select a flow for every new type' });
        return;
      }
      await goToFlowStatusRemapOrScreenMap(
        typeRemaps,
        statusRemaps,
        mergeFlowAssignments(typeRemaps, flowMaps)
      );
      return;
    }

    if (step === 'type-remap') {
      if (!allTypesMapped(removedTypes, typeRemaps)) {
        showNotice({ variant: 'warning', message: 'Select a target type for every row' });
        return;
      }
      // Status orphans next (before flow-map) so remapped activities keep valid statuses.
      await goToStatusRemapOrContinue(typeRemaps);
      return;
    }

    if (!canSaveEdit) {
      showNotice({ variant: 'warning', message: 'Name and at least one activity type are required' });
      return;
    }

    if (removedTypes.length > 0) {
      setStep('type-remap');
      return;
    }

    if (!isEditMode || !schemeId) {
      await persistAll([], []);
      return;
    }

    if (needsFlowMapStep) {
      setStep('flow-map');
      return;
    }

    if (needsAddedTypeMaps) {
      // Added types already covered by remap flows — still need screens.
      setStep('screen-map');
      return;
    }

    setSaving(true);
    setProgressLabel('Checking impact…');
    try {
      const res = await fetch(`${base}/api/workspace-settings/activity-schemes/${schemeId}/impact-preview`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(withWorkspace({ levels: levelsPayload })),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to preview impact');
      }
      const preview = await res.json();
      if (preview.requiresTypeRemap && preview.removedTypes?.length) {
        setRemovedTypes(preview.removedTypes);
        setStep('type-remap');
        setSaving(false);
        setProgressLabel(null);
        return;
      }
      await goToFlowMapOrContinue([]);
    } catch (error: any) {
      showNotice({ variant: 'warning', message: error.message || 'Failed to check impact' });
      setSaving(false);
      setProgressLabel(null);
    }
  };

  if (!isOpen) return null;

  const needsNextFromEdit = removedTypes.length > 0 || needsAddedTypeMaps;

  const primaryLabel =
    step === 'edit'
      ? needsNextFromEdit
        ? 'Next'
        : 'Save'
      : step === 'type-remap' ||
          step === 'status-remap' ||
          step === 'flow-map' ||
          step === 'flow-status-remap'
        ? 'Next'
        : 'Save';

  const saveEnabled =
    !readOnly &&
    (step === 'edit'
      ? canSaveEdit && !loading
      : step === 'type-remap'
        ? allTypesMapped(removedTypes, typeRemaps)
        : step === 'status-remap'
          ? allOrphansMapped(statusOrphans, statusRemaps)
          : step === 'flow-map'
            ? allFlowsMapped(addedTypesForFlowMap, flowMaps)
            : step === 'flow-status-remap'
              ? allOrphansMapped(flowStatusOrphans, flowStatusRemaps)
              : allScreensMapped(addedTypesForMaps, screenMaps));

  const selectedTypeIds = new Set(levels.flatMap((l) => l.types.map((t) => t.typeId)));
  const showBack = step !== 'edit';

  const flowOptions = flows.map((f: any) => ({
    id: f.id,
    name: f.name,
    version: f.version,
    latestPublishedVersionNumber: f.latestPublishedVersionNumber ?? f.version,
    isDraft: false,
    updatedAt: '',
    usageCount: f.usageCount ?? f._count?.assignments ?? 0,
    _count: f._count,
  }));

  return (
    <>
      <ConfigurationEditorModal
        isOpen={isOpen}
        onClose={onClose}
        name={name}
        description={description}
        onNameChange={setName}
        onDescriptionChange={setDescription}
        hideDescription
        readOnly={readOnly}
        banner={banner}
        saveLabel={primaryLabel}
        onSave={() => void handlePrimary()}
        saving={saving}
        saveEnabled={saveEnabled}
        showBack={showBack}
        onBack={handleBack}
      >
        {loading ? (
          <div style={{ padding: 24, color: '#667085' }}>Loading…</div>
        ) : step === 'type-remap' ? (
          <TypeSchemeTypeRemapStep
            removedTypes={removedTypes}
            flows={flows}
            flowAssignmentByTypeId={flowAssignmentByTypeId}
            value={typeRemaps}
            onChange={setTypeRemaps}
          />
        ) : step === 'flow-map' ? (
          <TypeSchemeFlowMapStep
            activityTypes={addedTypesForFlowMap}
            flows={flowOptions}
            mappings={flowMaps}
            onChange={setFlowMaps}
          />
        ) : step === 'status-remap' ? (
          <FlowStatusRemapStep orphans={statusOrphans} value={statusRemaps} onChange={setStatusRemaps} />
        ) : step === 'flow-status-remap' ? (
          <FlowStatusRemapStep
            orphans={flowStatusOrphans}
            value={flowStatusRemaps}
            onChange={setFlowStatusRemaps}
          />
        ) : step === 'screen-map' ? (
          <TypeSchemeScreenMapStep
            activityTypes={addedTypesForMaps}
            screens={screens}
            mappings={screenMaps}
            onChange={setScreenMaps}
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: 1, minHeight: 0 }}>
            <div style={metaRowStyle}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <InlineEditableText
                  variant="description"
                  value={description}
                  onChange={setDescription}
                  readOnly={readOnly}
                  emptyHint="Add a description…"
                />
              </div>
              <div style={{ width: 160, flexShrink: 0 }}>
                <div style={metaLabelStyle}>Max levels</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => void adjustMaxLevels(-1)}
                    disabled={maxLevels <= 1}
                    style={{ ...levelBtnStyle, opacity: maxLevels <= 1 ? 0.3 : 1 }}
                  >
                    <Minus size={16} />
                  </button>
                  <div style={levelDisplayStyle}>{maxLevels}</div>
                  <button
                    type="button"
                    onClick={() => void adjustMaxLevels(1)}
                    disabled={maxLevels >= 5}
                    style={{ ...levelBtnStyle, opacity: maxLevels >= 5 ? 0.3 : 1 }}
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>
            </div>

            <div style={hierarchyGridStyle}>
              <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                <h4 style={{ fontSize: 13, fontWeight: 600, margin: '0 0 8px', color: '#667085' }}>
                  Available Types
                </h4>
                <div style={availableListStyle}>
                  {availableTypes
                    .filter((t) => !selectedTypeIds.has(t.id))
                    .map((type) => (
                      <div key={type.id} onClick={() => handleAddType(type)} style={typeItemStyle}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ ...iconBoxStyle, background: type.color || '#F3F4F6' }}>
                            {renderIcon(type.icon, 14, '#fff')}
                          </div>
                          <span>{type.name}</span>
                        </div>
                        <ChevronRight size={14} color="#667085" />
                      </div>
                    ))}
                  {availableTypes.filter((t) => !selectedTypeIds.has(t.id)).length === 0 ? (
                    <div style={{ padding: 24, textAlign: 'center', color: '#667085', fontSize: 13 }}>
                      All types added
                    </div>
                  ) : null}
                </div>
              </div>
              <div style={{ minHeight: 0, overflow: 'auto' }}>
                <LevelBasedHierarchyEditor
                  levels={levels}
                  maxLevels={maxLevels}
                  onChange={setLevels}
                  onRemoveType={handleRemoveType}
                />
              </div>
            </div>
          </div>
        )}
      </ConfigurationEditorModal>

      {progressLabel ? (
        <div style={progressOverlayStyle}>
          <div style={progressCardStyle}>
            <Loader2 size={28} style={{ animation: 'spin 1s linear infinite' }} />
            <div style={{ fontSize: 14, fontWeight: 500 }}>{progressLabel}</div>
          </div>
        </div>
      ) : null}
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </>
  );
}

const metaRowStyle: React.CSSProperties = {
  display: 'flex',
  gap: 24,
  alignItems: 'flex-start',
  flexShrink: 0,
  paddingBottom: 8,
  borderBottom: '1px solid #EAECF0',
};

const metaLabelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  marginBottom: 6,
  textTransform: 'uppercase',
  letterSpacing: '0.4px',
};

const hierarchyGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '260px minmax(0, 1fr)',
  gap: 20,
  flex: 1,
  minHeight: 0,
};

const availableListStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 8,
  padding: 8,
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
};

const typeItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '8px 10px',
  borderRadius: 6,
  cursor: 'pointer',
  marginBottom: 4,
};

const iconBoxStyle: React.CSSProperties = {
  width: 20,
  height: 20,
  borderRadius: 4,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const levelBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 32,
  height: 32,
  border: '1px solid #EAECF0',
  borderRadius: 6,
  background: 'var(--ng-surface-panel, #fff)',
  cursor: 'pointer',
};

const levelDisplayStyle: React.CSSProperties = {
  fontSize: 18,
  fontWeight: 600,
  width: 40,
  textAlign: 'center',
  color: '#111827',
};

const progressOverlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 2200,
  background: 'rgba(0,0,0,0.35)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const progressCardStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: '28px 36px',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 12,
  boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)',
};
