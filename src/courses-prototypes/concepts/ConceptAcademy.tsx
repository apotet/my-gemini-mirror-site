import { useLocalWorkspaceDisplay } from '../../components/WorkspaceDisplay';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  ExternalLink,
  Eye,
  GitBranch,
  Layers,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Play,
  RotateCcw,
  Scan,
  Shield,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import academyHeroImg from '../../assets/images/courses_academy_topology_hero_1795857308194.jpg';
import {
  ACADEMY_EDGES,
  ACADEMY_NODES,
  ACADEMY_TIERS,
  CAREER_CATEGORIES,
  CAREER_ROLES,
  computeRoleReadiness,
  getRolesUsingNode,
  masteryLabel,
  masteryToPercent,
  resolveNodeMastery,
  type AcademyNode,
  type CareerRolePath,
  type MasteryStatus,
} from '../data/academyTopologyData';
import {
  COURSES_CATALOG,
  IP_ADDRESSING_MODULES,
  getCourseProgress,
} from '../data/coursesData';
import { SubnetBitVisualizer } from '../components/SubnetBitVisualizer';
import { FinalExamWidget } from '../components/FinalExamWidget';
import type { ConceptSharedProps } from '../types';

const CIDR_QUICK_REF = [
  { prefix: '/24', mask: '.0', hosts: '254' },
  { prefix: '/25', mask: '.128', hosts: '126' },
  { prefix: '/26', mask: '.192', hosts: '62' },
  { prefix: '/27', mask: '.224', hosts: '30' },
  { prefix: '/28', mask: '.240', hosts: '14' },
  { prefix: '/29', mask: '.248', hosts: '6' },
  { prefix: '/30', mask: '.252', hosts: '2' },
];

type AcademyMapMode = 'core' | 'evolution' | 'panorama';
type CrossCuttingLens = 'none' | 'security' | 'diagnostics';
type InspectorTab = 'node' | 'role';
type MobileCatalogTab = 'route' | 'careers';

export const ConceptAcademy: React.FC<ConceptSharedProps> = ({
  screen,
  isMobile,
  isDark,
  profile,
  completedModuleIds,
  activeModuleId,
  selectedCoursePreviewId,
  examMode,
  examAnswers,
  examSubmitted,
  completedResourceIds,
  onNavigateScreen,
  onOpenCourse,
  onSelectCoursePreview,
  onStartOrResumeModule,
  onSelectModule,
  onToggleModuleComplete,
  onOpenExternalResource,
  onChangeExamMode,
  onAnswerExamQuestion,
  onSubmitExam,
  onResetExam,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Personal path & career focus state
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [showSupportingNodes, setShowSupportingNodes] = useState<boolean>(false);
  const [mobileOnlyRolePath, setMobileOnlyRolePath] = useState<boolean>(false);
  const [mobileCatalogTab, setMobileCatalogTab] = useState<MobileCatalogTab>('route');

  // Reimagined Map Modes (each has its own independent layout — zero viewBox cropping!)
  const [mapMode, setMapMode] = useState<AcademyMapMode>('core');
  // Reimagined Cross-Cutting Disciplines as Interactive Companion Lenses
  const [activeLens, setActiveLens] = useState<CrossCuttingLens>('none');

  // Scalability & Viewport ergonomy: Auto-Fit, Zoom, Collapsible Inspector, Fullscreen
  const [zoomMode, setZoomMode] = useState<'fit' | 'manual'>('fit');
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(true);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('node');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  useLocalWorkspaceDisplay(isFullscreen, () => setIsFullscreen(false));

  // Escape key closes fullscreen cleanly
  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  const ipExamPassed =
    examMode === 'passed' ||
    (examMode === 'interactive' &&
      examSubmitted &&
      Object.entries(examAnswers).filter(([id, idx]) => {
        const map: Record<string, number> = { q1: 0, q2: 1, q3: 1, q4: 0, q5: 1 };
        return map[id] === idx;
      }).length >= 4);

  const ipHasPracticeDone =
    completedModuleIds.includes('mod-practice-hub') ||
    completedResourceIds.includes('trainer-ipv4') ||
    completedResourceIds.includes('trainer-ipv6');

  const ipCourse = COURSES_CATALOG.find((c) => c.id === 'ip-addressing')!;
  const ipProgress = getCourseProgress(ipCourse, profile, completedModuleIds.length, ipExamPassed);

  const masteryByNodeId = useMemo<Record<string, MasteryStatus>>(() => {
    const result: Record<string, MasteryStatus> = {};
    for (const node of ACADEMY_NODES) {
      result[node.id] = resolveNodeMastery(
        node,
        profile,
        completedModuleIds.length,
        ipHasPracticeDone,
        ipExamPassed
      );
    }
    return result;
  }, [profile, completedModuleIds.length, ipHasPracticeDone, ipExamPassed]);

  const selectedRole: CareerRolePath | null = useMemo(
    () => (selectedRoleId ? CAREER_ROLES.find((r) => r.id === selectedRoleId) ?? null : null),
    [selectedRoleId]
  );

  const roleReadiness = useMemo(
    () => (selectedRole ? computeRoleReadiness(selectedRole, masteryByNodeId) : null),
    [selectedRole, masteryByNodeId]
  );

  const recommendedNodeId = useMemo(() => {
    if (roleReadiness?.nextRecommendedNode) return roleReadiness.nextRecommendedNode.id;
    if (profile === 'newcomer') return 'net-basics';
    return ipExamPassed ? 'routing' : 'ip-addressing';
  }, [roleReadiness, profile, ipExamPassed]);

  const inspectedNode: AcademyNode = useMemo(() => {
    const match = selectedCoursePreviewId
      ? ACADEMY_NODES.find((n) => n.id === selectedCoursePreviewId)
      : null;
    if (match) return match;
    return ACADEMY_NODES.find((n) => n.id === recommendedNodeId) ?? ACADEMY_NODES[5];
  }, [selectedCoursePreviewId, recommendedNodeId]);

  const activeModule =
    IP_ADDRESSING_MODULES.find((m) => m.id === activeModuleId) ?? IP_ADDRESSING_MODULES[0];
  const activeIdx = IP_ADDRESSING_MODULES.findIndex((m) => m.id === activeModule.id);
  const nextIncompleteModule =
    IP_ADDRESSING_MODULES.find((m) => !completedModuleIds.includes(m.id)) ?? IP_ADDRESSING_MODULES[0];

  const ecosystemStats = useMemo(() => {
    let verified = 0;
    let practiced = 0;
    let studied = 0;
    for (const node of ACADEMY_NODES) {
      const st = masteryByNodeId[node.id];
      if (st === 'verified') verified++;
      else if (st === 'practiced') practiced++;
      else if (st === 'studied') studied++;
    }
    return { verified, practiced, studied, total: ACADEMY_NODES.length };
  }, [masteryByNodeId]);

  const handleToggleRole = (roleId: string | null, switchToCoreMap = false) => {
    if (roleId === null || (roleId === selectedRoleId && !switchToCoreMap)) {
      setSelectedRoleId(null);
      setInspectorTab('node');
      setMobileOnlyRolePath(false);
    } else {
      setSelectedRoleId(roleId);
      setInspectorTab('role');
      if (!isMobile) setInspectorOpen(true);
      if (switchToCoreMap) {
        if (isMobile) setMobileCatalogTab('route');
        else setMapMode('core');
      }
    }
  };

  const handleSelectNode = (nodeId: string) => {
    onSelectCoursePreview(nodeId);
    setInspectorTab('node');
    if (!isMobile) setInspectorOpen(true);
  };

  const handleToggleLens = (lens: Exclude<CrossCuttingLens, 'none'>) => {
    setActiveLens((prev) => {
      const next = prev === lens ? 'none' : lens;
      if (next === 'security') {
        onSelectCoursePreview('network-security');
        setInspectorTab('node');
      } else if (next === 'diagnostics') {
        onSelectCoursePreview('monitoring-diagnostics');
        setInspectorTab('node');
      }
      return next;
    });
  };

  const handleZoomStep = (delta: number) => {
    setZoomMode('manual');
    setZoomPercent((prev) => Math.min(150, Math.max(75, prev + delta)));
  };

  const handleAutoFit = () => {
    setZoomMode('fit');
    setZoomPercent(100);
  };

  const gridBg = isDark ? 'academy-grid-dark' : 'academy-grid-light';

  const getMasteryColor = (status: MasteryStatus) => {
    if (status === 'verified') return isDark ? '#34d399' : '#059669';
    if (status === 'practiced') return isDark ? '#38bdf8' : '#0284c7';
    if (status === 'studied') return isDark ? '#fbbf24' : '#d97706';
    return isDark ? '#475569' : '#94a3b8';
  };

  const getMasteryTextClass = (status: MasteryStatus) => {
    if (status === 'verified') return 'text-emerald-700 dark:text-emerald-400';
    if (status === 'practiced') return 'text-sky-700 dark:text-sky-400';
    if (status === 'studied') return 'text-amber-700 dark:text-amber-400';
    return 'text-slate-500 dark:text-slate-400';
  };

  /* -------------------------------------------------------------------------- */
  /* REUSABLE HONEST TWO-SEGMENT PROFESSION BAR                                 */
  /* Shows network share vs mandatory non-network core (zero false mastery!)    */
  /* -------------------------------------------------------------------------- */
  const renderHonestRoleBar = (
    role: CareerRolePath,
    readiness: ReturnType<typeof computeRoleReadiness>,
    compact = false
  ) => {
    const accent = isDark ? role.accentHexDark : role.accentHexLight;
    const verifiedOverall = readiness.overallProfessionVerifiedPercent;
    const exposureOverall = Math.round(
      (readiness.networkExposurePercent / 100) * role.networkWeightPercent
    );
    const nonNetWeight = 100 - role.networkWeightPercent;

    return (
      <div className="space-y-1.5">
        <div
          className={`${compact ? 'h-2' : 'h-2.5'} w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex`}
          title={`Сетевая часть профессии: ${role.networkWeightPercent}% · Вне-сетевое ядро: ${nonNetWeight}%`}
        >
          {/* Network share container */}
          <div
            className="h-full relative bg-slate-200 dark:bg-slate-800 overflow-hidden"
            style={{ width: `${role.networkWeightPercent}%` }}
          >
            {/* Exposure (practice/theory) inside network share */}
            <div
              className="absolute inset-y-0 left-0 bg-amber-400/75 dark:bg-amber-400/60 transition-all"
              style={{ width: `${readiness.networkExposurePercent}%` }}
            />
            {/* Verified mastery inside network share */}
            <div
              className="absolute inset-y-0 left-0 transition-all"
              style={{
                width: `${readiness.networkVerifiedPercent}%`,
                backgroundColor: accent,
              }}
            />
          </div>

          {/* Non-network core boundary (distinct hatched surface) */}
          {nonNetWeight > 0 && (
            <div
              className="h-full border-l border-white dark:border-slate-950"
              style={{
                width: `${nonNetWeight}%`,
                backgroundImage: isDark
                  ? 'repeating-linear-gradient(135deg, rgba(148,163,184,0.22) 0 4px, rgba(30,41,59,0.5) 4px 8px)'
                  : 'repeating-linear-gradient(135deg, rgba(100,116,139,0.24) 0 4px, rgba(226,232,240,0.85) 4px 8px)',
              }}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tech">
          <span className="text-slate-700 dark:text-slate-300">
            Сетевая база:{' '}
            <strong style={{ color: accent }}>
              {readiness.verifiedCount}/{readiness.totalCritical}
            </strong>{' '}
            <span className="text-slate-500 dark:text-slate-400">
              ({verifiedOverall}% от роли)
            </span>
          </span>
          {nonNetWeight > 0 ? (
            <span className="text-slate-500 dark:text-slate-400">
              +{nonNetWeight}% вне NetOps
            </span>
          ) : (
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
              Сетевая модель роли
            </span>
          )}
        </div>
        {!compact && exposureOverall > verifiedOverall && (
          <div className="text-[10px] text-amber-700 dark:text-amber-300">
            Жёлтый участок — теория и практика без итоговой аттестации (не засчитано в квалификацию).
          </div>
        )}
      </div>
    );
  };

  /* -------------------------------------------------------------------------- */
  /* SHARED INSPECTOR PANEL (Node Dossier & Personal Role Transition Dossier)   */
  /* -------------------------------------------------------------------------- */
  const renderDesktopInspector = (
    roleAccent: string,
    inspectedRoles: CareerRolePath[],
    inspectedMastery: MasteryStatus
  ) => (
    <aside className="bg-white dark:bg-[#111b2e] border border-slate-300/90 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 min-h-0 overflow-hidden">
      {/* Inspector Header + Mode Switcher */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono-tech font-semibold text-slate-500 dark:text-slate-400">
            Инженерный инспектор
          </span>
          <button
            type="button"
            onClick={() => setInspectorOpen(false)}
            title="Свернуть панель инспектора"
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <PanelRightClose className="w-4 h-4" />
          </button>
        </div>

        {selectedRole && (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setInspectorTab('role')}
              className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-colors ${
                inspectorTab === 'role'
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Роль · {selectedRole.shortTitle}
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('node')}
              className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-colors ${
                inspectorTab === 'node'
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Узел · {inspectedNode.code}
            </button>
          </div>
        )}
      </div>

      {inspectorTab === 'role' && selectedRole && roleReadiness ? (
        /* ---------------- ROLE DOSSIER WITH QUALIFICATION BOUNDARY ---------------- */
        <div className="space-y-4 flex-1 overflow-y-auto pr-0.5">
          <div className="space-y-1.5">
            <div className="text-xs font-mono-tech font-semibold" style={{ color: roleAccent }}>
              {selectedRole.code} · {selectedRole.categoryLabel}
            </div>
            <h2 className="text-xl font-display-academy font-bold text-slate-900 dark:text-slate-50 leading-tight">
              {selectedRole.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {selectedRole.description}
            </p>
          </div>

          {/* Honest Two-Segment Qualification Card */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0d1626] border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Демонстрационная оценка роли
              </span>
              <span className="font-mono-tech text-base font-bold" style={{ color: roleAccent }}>
                {roleReadiness.overallProfessionVerifiedPercent}%
              </span>
            </div>

            {renderHonestRoleBar(selectedRole, roleReadiness)}

            <p className="text-[11px] text-slate-600 dark:text-slate-400 pt-1.5 border-t border-slate-200 dark:border-slate-800 leading-relaxed">
              {selectedRole.qualificationBoundaryNote}
            </p>
          </div>

          {/* Non-Network Core Skills (explicitly separated for adjacent & senior roles!) */}
          {selectedRole.nonNetworkCoreSkills.length > 0 && (
            <div className="space-y-2 p-3 rounded-xl bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Обязательно вне сетевого трека ({100 - selectedRole.networkWeightPercent}% профессии)
              </div>
              <ul className="space-y-1.5">
                {selectedRole.nonNetworkCoreSkills.map((skill) => (
                  <li
                    key={skill}
                    className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 leading-snug"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-500 dark:text-slate-400" />
                    <span>{skill}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Critical Network Nodes Checklist */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Критичные узлы NetOps ({selectedRole.criticalNodeIds.length})
            </div>
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              {selectedRole.criticalNodeIds.map((nid) => {
                const node = ACADEMY_NODES.find((n) => n.id === nid);
                if (!node) return null;
                const st = masteryByNodeId[node.id];
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => handleSelectNode(node.id)}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                      <span className="font-mono-tech text-[10px] text-slate-400 mr-1.5">
                        {node.code}
                      </span>
                      {node.shortTitle}
                    </span>
                    <span
                      className={`font-mono-tech text-[10px] font-semibold shrink-0 ${getMasteryTextClass(st)}`}
                    >
                      {masteryLabel(st)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* ---------------- INDIVIDUAL COMPETENCY NODE DOSSIER ---------------- */
        <div className="space-y-4 flex-1 overflow-y-auto pr-0.5">
          <div className="flex items-center justify-between gap-2 text-xs font-mono-tech">
            <span className="text-blue-700 dark:text-sky-400 font-semibold">
              {inspectedNode.code} · {inspectedNode.tierLabel}
            </span>
            <span className={`font-semibold ${getMasteryTextClass(inspectedMastery)}`}>
              {masteryLabel(inspectedMastery)}
            </span>
          </div>

          <div>
            <h2 className="text-xl font-display-academy font-bold text-slate-900 dark:text-slate-50 leading-tight">
              {inspectedNode.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-1.5">
              {inspectedNode.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-200 dark:border-slate-800">
            <span>{inspectedNode.difficulty}</span>
            <span aria-hidden="true">·</span>
            <span>{inspectedNode.durationLabel}</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                inspectedNode.accessFormat === 'pro_lab'
                  ? 'text-indigo-700 dark:text-indigo-300 font-medium'
                  : 'text-emerald-700 dark:text-emerald-400 font-medium'
              }
            >
              {inspectedNode.accessLabel}
            </span>
          </div>

          {/* Why It Matters */}
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0d1626] border border-slate-200/80 dark:border-slate-800 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Инженерная ценность
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {inspectedNode.whyItMatters}
            </p>
          </div>

          {/* Embedded Security & Diagnostics checkpoints for this node */}
          {inspectedNode.tier !== 'crosscutting' && (
            <div className="grid grid-cols-1 gap-2">
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex items-start gap-2">
                <Shield className="w-3.5 h-3.5 text-blue-700 dark:text-sky-400 shrink-0 mt-0.5" />
                <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                  <strong className="text-slate-900 dark:text-slate-100">Безопасность: </strong>
                  {inspectedNode.securityNote}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex items-start gap-2">
                <Activity className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                  <strong className="text-slate-900 dark:text-slate-100">Диагностика: </strong>
                  {inspectedNode.diagnosticsNote}
                </div>
              </div>
            </div>
          )}

          {/* Honesty Notice when theory-only */}
          {inspectedMastery === 'studied' && (
            <div className="p-3 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-300/70 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 leading-snug">
              <strong>Только теория:</strong> прочитанные уроки не равны подтверждённому навыку — требуется практика и аттестация ≥80%.
            </div>
          )}

          {/* Cross-cutting progression stages */}
          {inspectedNode.crosscuttingStages && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Как встроена в каждый этап топологии
              </div>
              <ul className="space-y-1.5">
                {inspectedNode.crosscuttingStages.map((stage) => (
                  <li
                    key={stage}
                    className="text-[11px] font-mono-tech text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-2 rounded border border-slate-200/80 dark:border-slate-800 leading-snug"
                  >
                    {stage}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Prerequisites */}
          <div className="space-y-1.5 text-xs">
            <div className="text-slate-500 dark:text-slate-400 font-medium">Опирается на:</div>
            {inspectedNode.prerequisites.length === 0 ? (
              <div className="text-slate-800 dark:text-slate-200 font-medium">
                Входная точка — предварительная база не требуется
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {inspectedNode.prerequisites.map((pid) => {
                  const pre = ACADEMY_NODES.find((n) => n.id === pid);
                  if (!pre) return null;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => handleSelectNode(pid)}
                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-600 dark:hover:border-sky-400 transition-colors"
                    >
                      {pre.code} · {pre.shortTitle}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Shared across roles */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Востребовано в ролях ({inspectedRoles.length} из {CAREER_ROLES.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {inspectedRoles.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => handleToggleRole(r.id)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
                    selectedRoleId === r.id
                      ? 'bg-slate-900 dark:bg-sky-400 text-white dark:text-slate-950 border-slate-900 dark:border-sky-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-600 dark:hover:border-sky-400'
                  }`}
                >
                  {r.shortTitle}
                </button>
              ))}
            </div>
          </div>

          {/* Outcomes */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Подтверждаемый результат
            </div>
            <ul className="space-y-1.5">
              {inspectedNode.outcomes.map((o) => (
                <li
                  key={o}
                  className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 leading-snug"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-700 dark:text-sky-400 shrink-0 mt-0.5" />
                  <span>{o}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Inspector Action Footer */}
      <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
        {inspectorTab === 'role' && selectedRole && roleReadiness ? (
          <>
            {mapMode === 'evolution' && (
              <button
                type="button"
                onClick={() => setMapMode('core')}
                className="w-full min-h-[42px] px-4 py-2 rounded-lg text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
                style={{ backgroundColor: roleAccent }}
              >
                <span>Показать путь на карте компетенций</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setIsFullscreen(false);
                onOpenCourse('ip-addressing');
              }}
              className={`w-full min-h-[42px] px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                mapMode === 'evolution'
                  ? 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  : 'text-white dark:text-slate-950 hover:opacity-90'
              }`}
              style={mapMode === 'evolution' ? undefined : { backgroundColor: roleAccent }}
            >
              <span>Открыть ключевой узел NET-05 · IP-адресация</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </>
        ) : inspectedNode.hasInteractiveCourse ? (
          <>
            <button
              type="button"
              onClick={() => {
                setIsFullscreen(false);
                onOpenCourse('ip-addressing');
              }}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-600 dark:bg-sky-400 dark:hover:bg-sky-300 text-white dark:text-slate-950 text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
            >
              <span>Открыть паспорт курса</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsFullscreen(false);
                onStartOrResumeModule(nextIncompleteModule.id);
              }}
              className="w-full min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
            >
              {completedModuleIds.length > 0
                ? `Продолжить · Точка ${nextIncompleteModule.index}`
                : 'Перейти к Точке 1'}
            </button>
          </>
        ) : (
          <>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              Демо-узел топологии. Полное прохождение с тренажёрами и аттестацией открыто в{' '}
              <strong className="text-slate-800 dark:text-slate-200">NET-05 · IP-адресация</strong>.
            </div>
            <button
              type="button"
              onClick={() => {
                setIsFullscreen(false);
                onOpenCourse('ip-addressing');
              }}
              className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-600 dark:bg-sky-400 dark:hover:bg-sky-300 text-white dark:text-slate-950 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
            >
              <span>Открыть NET-05 · IP-адресация</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
    </aside>
  );

  /* -------------------------------------------------------------------------- */
  /* SCREEN 1: REIMAGINED NETOPS ACADEMY TOPOLOGY & EVOLUTION                   */
  /* -------------------------------------------------------------------------- */
  const renderCatalog = () => {
    const upstreamSet = new Set(inspectedNode.prerequisites);
    const downstreamSet = new Set(
      ACADEMY_NODES.filter((n) => n.prerequisites.includes(inspectedNode.id)).map((n) => n.id)
    );

    const criticalSet = new Set(selectedRole?.criticalNodeIds ?? []);
    const supportingSet = new Set(selectedRole?.supportingNodeIds ?? []);
    const roleAccent = selectedRole
      ? isDark
        ? selectedRole.accentHexDark
        : selectedRole.accentHexLight
      : isDark
        ? '#38bdf8'
        : '#1d4ed8';

    const isNodeCriticalForRole = (nodeId: string) => !selectedRole || criticalSet.has(nodeId);
    const isNodeSupportingForRole = (nodeId: string) =>
      Boolean(selectedRole) && !criticalSet.has(nodeId) && supportingSet.has(nodeId);

    const getNodeOpacity = (nodeId: string) => {
      if (!selectedRole) return 1;
      if (criticalSet.has(nodeId)) return 1;
      if (showSupportingNodes && supportingSet.has(nodeId)) return 0.62;
      return 0.2;
    };

    const regularNodes = ACADEMY_NODES.filter((n) => n.tier !== 'crosscutting');
    const securityNode = ACADEMY_NODES.find((n) => n.id === 'network-security')!;
    const monitoringNode = ACADEMY_NODES.find((n) => n.id === 'monitoring-diagnostics')!;
    const inspectedRoles = getRolesUsingNode(inspectedNode.id);
    const inspectedMastery = masteryByNodeId[inspectedNode.id];

    const getRoleAnchorNodes = (role: CareerRolePath): AcademyNode[] => {
      const preferredOrder = [
        'network-design',
        'cloud-virtual-net',
        'net-automation',
        'industrial-networks',
        'bgp-wan',
        'wireless',
        'ip-telephony',
        'routing',
      ];
      const anchors: AcademyNode[] = [];
      for (const id of preferredOrder) {
        if (role.criticalNodeIds.includes(id)) {
          const found = regularNodes.find((n) => n.id === id);
          if (found) anchors.push(found);
        }
        if (anchors.length >= 2) break;
      }
      return anchors;
    };

    const secMastery = masteryByNodeId['network-security'];
    const opsMastery = masteryByNodeId['monitoring-diagnostics'];
    const secDimmed = Boolean(selectedRole) && !criticalSet.has('network-security');
    const opsDimmed = Boolean(selectedRole) && !criticalSet.has('monitoring-diagnostics');

    /* ---------------------- CORE MAP SVG (940 × 480, ZERO CLIP) ---------------------- */
    const renderCoreMapSvg = () => {
      const nodeW = 168;
      const nodeH = 66;
      const halfW = nodeW / 2;
      const halfH = nodeH / 2;

      return (
        <svg
          viewBox="0 0 940 480"
          preserveAspectRatio="xMidYMid meet"
          className={
            zoomMode === 'fit'
              ? 'w-full h-auto max-h-full block select-none'
              : 'h-auto block select-none shrink-0'
          }
          style={
            zoomMode === 'manual'
              ? { width: `${zoomPercent}%`, minWidth: `${(940 * zoomPercent) / 100}px` }
              : undefined
          }
          role="img"
          aria-label="Интерактивная карта 16 сетевых направлений NetOps Academy"
        >
          {/* Subtle vertical tier guide bands */}
          {[112, 344, 584, 822].map((cx, i) => (
            <rect
              key={`band-${cx}`}
              x={cx - 94}
              y={14}
              width={188}
              height={452}
              rx={12}
              fill={
                i % 2 === 0
                  ? isDark
                    ? 'rgba(15, 23, 42, 0.32)'
                    : 'rgba(241, 245, 249, 0.55)'
                  : 'transparent'
              }
            />
          ))}

          {/* Dependency Bezier edges */}
          {ACADEMY_EDGES.map((edge) => {
            const from = regularNodes.find((n) => n.id === edge.from);
            const to = regularNodes.find((n) => n.id === edge.to);
            if (!from || !to) return null;

            const x1 = from.corePos.x + halfW;
            const y1 = from.corePos.y;
            const x2 = to.corePos.x - halfW;
            const y2 = to.corePos.y;
            const dx = x2 - x1;
            const cx1 = x1 + dx * 0.45;
            const cx2 = x2 - dx * 0.45;

            const bothCritical =
              Boolean(selectedRole) && criticalSet.has(edge.from) && criticalSet.has(edge.to);
            const touchesSelected =
              !selectedRole && (edge.from === inspectedNode.id || edge.to === inspectedNode.id);
            const fromVerified = masteryByNodeId[edge.from] === 'verified';

            const edgeOpacity = selectedRole
              ? bothCritical
                ? 0.95
                : 0.1
              : touchesSelected
                ? 1
                : 0.62;

            const strokeColor = bothCritical
              ? roleAccent
              : touchesSelected
                ? isDark
                  ? '#38bdf8'
                  : '#1d4ed8'
                : fromVerified
                  ? isDark
                    ? '#10b981'
                    : '#059669'
                  : isDark
                    ? '#334155'
                    : '#cbd5e1';

            return (
              <path
                key={`core-edge-${edge.from}-${edge.to}`}
                d={`M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke={strokeColor}
                strokeWidth={bothCritical || touchesSelected ? 2.4 : 1.35}
                strokeDasharray={
                  bothCritical || touchesSelected || fromVerified ? undefined : '4 4'
                }
                className="transition-opacity duration-300"
                style={{ opacity: edgeOpacity }}
              />
            );
          })}

          {/* Crisp Readable Nodes */}
          {regularNodes.map((node) => {
            const status = masteryByNodeId[node.id];
            const pct = masteryToPercent(status);
            const isSelected = inspectedNode.id === node.id && inspectorTab === 'node';
            const isRecommended = node.id === recommendedNodeId;
            const isRelated = upstreamSet.has(node.id) || downstreamSet.has(node.id);
            const nodeOpacity = getNodeOpacity(node.id);
            const isCritical = isNodeCriticalForRole(node.id);
            const isSupporting = isNodeSupportingForRole(node.id);

            const lensAccent =
              activeLens === 'security'
                ? isDark
                  ? '#38bdf8'
                  : '#1d4ed8'
                : activeLens === 'diagnostics'
                  ? isDark
                    ? '#34d399'
                    : '#059669'
                  : null;

            const strokeColor = isSelected
              ? isDark
                ? '#38bdf8'
                : '#1d4ed8'
              : selectedRole && isCritical
                ? roleAccent
                : lensAccent
                  ? lensAccent
                  : status === 'verified'
                    ? isDark
                      ? '#10b981'
                      : '#059669'
                    : isRecommended
                      ? isDark
                        ? '#f59e0b'
                        : '#d97706'
                      : isRelated && !selectedRole
                        ? isDark
                          ? '#64748b'
                          : '#94a3b8'
                        : isDark
                          ? '#1e293b'
                          : '#cbd5e1';

            const fillBg = isSelected
              ? isDark
                ? '#172a46'
                : '#eff6ff'
              : isDark
                ? '#0f192d'
                : '#ffffff';

            const textPrimary = isDark ? '#f1f5f9' : '#0f172a';
            const textMuted = isDark ? '#94a3b8' : '#64748b';
            const subline =
              activeLens === 'security'
                ? node.securityNote
                : activeLens === 'diagnostics'
                  ? node.diagnosticsNote
                  : node.hasInteractiveCourse
                    ? 'Интерактивный курс · 6 шагов'
                    : `${node.difficulty} · ${node.accessLabel}`;
            const clippedSubline =
              subline.length > 29 ? `${subline.slice(0, 28)}…` : subline;

            return (
              <g
                key={`core-node-${node.id}`}
                transform={`translate(${node.corePos.x - halfW}, ${node.corePos.y - halfH})`}
                onClick={() => handleSelectNode(node.id)}
                onDoubleClick={() => {
                  if (node.hasInteractiveCourse) {
                    setIsFullscreen(false);
                    onOpenCourse('ip-addressing');
                  }
                }}
                className="cursor-pointer transition-opacity duration-300"
                style={{ opacity: nodeOpacity }}
              >
                {selectedRole && isCritical && (
                  <rect
                    x="-3"
                    y="-3"
                    width={nodeW + 6}
                    height={nodeH + 6}
                    rx="11"
                    fill="none"
                    stroke={roleAccent}
                    strokeWidth="1.25"
                    opacity={0.35}
                  />
                )}

                <rect
                  width={nodeW}
                  height={nodeH}
                  rx="9"
                  fill={fillBg}
                  stroke={strokeColor}
                  strokeWidth={isSelected || (selectedRole && isCritical) ? 2.2 : 1.3}
                  strokeDasharray={
                    isSupporting && showSupportingNodes
                      ? '4 3'
                      : status === 'studied' && !selectedRole && activeLens === 'none'
                        ? '5 2'
                        : undefined
                  }
                />

                {/* Top mastery progress bar */}
                <rect
                  x="1"
                  y="1"
                  width={Math.max(0, ((nodeW - 2) * pct) / 100)}
                  height="3.5"
                  rx="1.75"
                  fill={getMasteryColor(status)}
                />

                {/* Top row: Code + Mastery status */}
                <text
                  x="11"
                  y="20"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="600"
                  fill={
                    status === 'verified'
                      ? isDark
                        ? '#34d399'
                        : '#059669'
                      : status === 'studied'
                        ? isDark
                          ? '#fbbf24'
                          : '#b45309'
                        : textMuted
                  }
                >
                  {node.code} · {masteryLabel(status)}
                </text>

                {/* Subtle S/D micro-marker when companion lens active */}
                {activeLens !== 'none' && (
                  <g transform={`translate(${nodeW - 24}, 9)`}>
                    <rect
                      width="15"
                      height="14"
                      rx="3.5"
                      fill={
                        activeLens === 'security'
                          ? isDark
                            ? 'rgba(56,189,248,0.18)'
                            : 'rgba(29,78,216,0.12)'
                          : isDark
                            ? 'rgba(52,211,153,0.18)'
                            : 'rgba(5,150,105,0.12)'
                      }
                    />
                    <text
                      x="7.5"
                      y="10.2"
                      textAnchor="middle"
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="700"
                      fill={lensAccent ?? textPrimary}
                    >
                      {activeLens === 'security' ? 'S' : 'D'}
                    </text>
                  </g>
                )}

                {/* Title */}
                <text
                  x="11"
                  y="39"
                  fontSize="12"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fontWeight="700"
                  fill={textPrimary}
                >
                  {node.shortTitle}
                </text>

                {/* Subline (dynamically reflects active Security/Diagnostics lens!) */}
                <text
                  x="11"
                  y="55"
                  fontSize="9.2"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fill={activeLens !== 'none' ? lensAccent ?? textMuted : textMuted}
                >
                  {clippedSubline}
                </text>
              </g>
            );
          })}
        </svg>
      );
    };

    /* -------------------- FULL PANORAMA SVG (1360 × 564, ZERO CLIP) -------------------- */
    const renderPanoramaSvg = () => {
      const nodeW = 160;
      const nodeH = 60;
      const halfW = nodeW / 2;
      const halfH = nodeH / 2;

      return (
        <svg
          viewBox="0 0 1360 564"
          preserveAspectRatio="xMidYMid meet"
          className={
            zoomMode === 'fit'
              ? 'w-full h-auto max-h-full block select-none'
              : 'h-auto block select-none shrink-0'
          }
          style={
            zoomMode === 'manual'
              ? { width: `${zoomPercent}%`, minWidth: `${(1360 * zoomPercent) / 100}px` }
              : undefined
          }
          role="img"
          aria-label="Полная панорама компетенций NetOps Academy и развилка 9 профессий"
        >
          {/* Clean vertical divider between Network Graph and Career Evolution */}
          <line
            x1="908"
            y1="16"
            x2="908"
            y2="548"
            stroke={isDark ? '#1e293b' : '#cbd5e1'}
            strokeWidth="1.2"
            strokeDasharray="4 4"
          />

          {/* Core edges */}
          {ACADEMY_EDGES.map((edge) => {
            const from = regularNodes.find((n) => n.id === edge.from);
            const to = regularNodes.find((n) => n.id === edge.to);
            if (!from || !to) return null;

            const x1 = from.panoramaPos.x + halfW;
            const y1 = from.panoramaPos.y;
            const x2 = to.panoramaPos.x - halfW;
            const y2 = to.panoramaPos.y;
            const cx1 = x1 + (x2 - x1) * 0.45;
            const cx2 = x2 - (x2 - x1) * 0.45;

            const bothCritical =
              Boolean(selectedRole) && criticalSet.has(edge.from) && criticalSet.has(edge.to);
            const touchesSelected =
              !selectedRole && (edge.from === inspectedNode.id || edge.to === inspectedNode.id);
            const fromVerified = masteryByNodeId[edge.from] === 'verified';

            return (
              <path
                key={`pan-edge-${edge.from}-${edge.to}`}
                d={`M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke={
                  bothCritical
                    ? roleAccent
                    : touchesSelected
                      ? isDark
                        ? '#38bdf8'
                        : '#1d4ed8'
                      : fromVerified
                        ? isDark
                          ? '#10b981'
                          : '#059669'
                        : isDark
                          ? '#334155'
                          : '#cbd5e1'
                }
                strokeWidth={bothCritical || touchesSelected ? 2.4 : 1.25}
                strokeDasharray={
                  bothCritical || touchesSelected || fromVerified ? undefined : '4 4'
                }
                className="transition-opacity duration-300"
                style={{
                  opacity: selectedRole ? (bothCritical ? 0.95 : 0.1) : touchesSelected ? 1 : 0.6,
                }}
              />
            );
          })}

          {/* Evolution fork curves to the 9 Career Roles */}
          {CAREER_ROLES.map((role) => {
            const isRoleActive = selectedRoleId === role.id;
            const anchors = getRoleAnchorNodes(role);
            const forkX = 948;
            const forkY = role.panoramaY;
            const accent = isDark ? role.accentHexDark : role.accentHexLight;
            const opacity = selectedRoleId ? (isRoleActive ? 0.95 : 0.08) : 0.28;

            return (
              <g
                key={`pan-fork-${role.id}`}
                className="transition-opacity duration-300"
                style={{ opacity }}
              >
                {anchors.map((anchor) => {
                  const x1 = anchor.panoramaPos.x + halfW;
                  const y1 = anchor.panoramaPos.y;
                  const cx1 = x1 + (forkX - x1) * 0.46;
                  const cx2 = forkX - (forkX - x1) * 0.4;
                  return (
                    <path
                      key={`${anchor.id}-${role.id}`}
                      d={`M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${forkY}, ${forkX} ${forkY}`}
                      fill="none"
                      stroke={isRoleActive ? accent : isDark ? '#475569' : '#94a3b8'}
                      strokeWidth={isRoleActive ? 2.4 : 1.15}
                      strokeDasharray={isRoleActive ? undefined : '3 4'}
                    />
                  );
                })}
              </g>
            );
          })}

          {/* 16 Core Nodes */}
          {regularNodes.map((node) => {
            const status = masteryByNodeId[node.id];
            const pct = masteryToPercent(status);
            const isSelected = inspectedNode.id === node.id && inspectorTab === 'node';
            const isCritical = isNodeCriticalForRole(node.id);
            const nodeOpacity = getNodeOpacity(node.id);

            const strokeColor = isSelected
              ? isDark
                ? '#38bdf8'
                : '#1d4ed8'
              : selectedRole && isCritical
                ? roleAccent
                : status === 'verified'
                  ? isDark
                    ? '#10b981'
                    : '#059669'
                  : isDark
                    ? '#1e293b'
                    : '#cbd5e1';

            return (
              <g
                key={`pan-node-${node.id}`}
                transform={`translate(${node.panoramaPos.x - halfW}, ${node.panoramaPos.y - halfH})`}
                onClick={() => handleSelectNode(node.id)}
                onDoubleClick={() => {
                  if (node.hasInteractiveCourse) {
                    setIsFullscreen(false);
                    onOpenCourse('ip-addressing');
                  }
                }}
                className="cursor-pointer transition-opacity duration-300"
                style={{ opacity: nodeOpacity }}
              >
                <rect
                  width={nodeW}
                  height={nodeH}
                  rx="8"
                  fill={
                    isSelected
                      ? isDark
                        ? '#172a46'
                        : '#eff6ff'
                      : isDark
                        ? '#0f192d'
                        : '#ffffff'
                  }
                  stroke={strokeColor}
                  strokeWidth={isSelected || (selectedRole && isCritical) ? 2.2 : 1.2}
                />
                <rect
                  x="1"
                  y="1"
                  width={Math.max(0, ((nodeW - 2) * pct) / 100)}
                  height="3"
                  rx="1.5"
                  fill={getMasteryColor(status)}
                />
                <text
                  x="9"
                  y="19"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="600"
                  fill={
                    status === 'verified'
                      ? isDark
                        ? '#34d399'
                        : '#059669'
                      : isDark
                        ? '#94a3b8'
                        : '#64748b'
                  }
                >
                  {node.code} · {masteryLabel(status)}
                </text>
                <text
                  x="9"
                  y="37"
                  fontSize="11.2"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fontWeight="700"
                  fill={isDark ? '#f1f5f9' : '#0f172a'}
                >
                  {node.shortTitle}
                </text>
                <text
                  x="9"
                  y="51"
                  fontSize="8.8"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fill={isDark ? '#94a3b8' : '#64748b'}
                >
                  {node.difficulty} · {node.accessLabel}
                </text>
              </g>
            );
          })}

          {/* 9 Career Role Nodes with Honest Two-Segment Bar */}
          {CAREER_ROLES.map((role) => {
            const isActive = selectedRoleId === role.id;
            const readiness = computeRoleReadiness(role, masteryByNodeId);
            const accent = isDark ? role.accentHexDark : role.accentHexLight;
            const opacity = selectedRoleId ? (isActive ? 1 : 0.22) : 1;
            const barTotalW = 358;
            const netShareW = (barTotalW * role.networkWeightPercent) / 100;
            const netVerifiedW = (netShareW * readiness.networkVerifiedPercent) / 100;
            const nonNetW = barTotalW - netShareW;

            return (
              <g
                key={`pan-role-${role.id}`}
                transform={`translate(948, ${role.panoramaY - 24})`}
                onClick={() => handleToggleRole(role.id)}
                className="cursor-pointer transition-opacity duration-300"
                style={{ opacity }}
              >
                <rect
                  width="386"
                  height="48"
                  rx="8"
                  fill={
                    isActive
                      ? isDark
                        ? '#172943'
                        : '#eff6ff'
                      : isDark
                        ? '#0f192d'
                        : '#ffffff'
                  }
                  stroke={isActive ? accent : isDark ? '#25354f' : '#cbd5e1'}
                  strokeWidth={isActive ? 2.2 : 1.2}
                />
                <rect x="0.5" y="6" width="3" height="36" rx="1.5" fill={accent} />

                <text
                  x="13"
                  y="19"
                  fontSize="11.5"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fontWeight="700"
                  fill={isDark ? '#f1f5f9' : '#0f172a'}
                >
                  {role.title}
                </text>
                <text
                  x="374"
                  y="19"
                  textAnchor="end"
                  fontSize="9.2"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="600"
                  fill={accent}
                >
                  {role.categoryLabel}
                </text>
                <text
                  x="13"
                  y="33"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                  fill={isDark ? '#94a3b8' : '#64748b'}
                >
                  Сети: {readiness.verifiedCount}/{readiness.totalCritical} ({readiness.overallProfessionVerifiedPercent}% от роли)
                  {nonNetW > 0 ? ` · +${100 - role.networkWeightPercent}% вне NetOps` : ' · Сетевая модель роли'}
                </text>

                {/* Honest Two-Segment Bar inside Panorama Role Card */}
                <rect
                  x="13"
                  y="39"
                  width={netShareW}
                  height="3.5"
                  rx="1.5"
                  fill={isDark ? '#1e293b' : '#e2e8f0'}
                />
                <rect
                  x="13"
                  y="39"
                  width={Math.max(0, netVerifiedW)}
                  height="3.5"
                  rx="1.5"
                  fill={accent}
                />
                {nonNetW > 0 && (
                  <rect
                    x={13 + netShareW + 2}
                    y="39"
                    width={Math.max(0, nonNetW - 2)}
                    height="3.5"
                    rx="1.5"
                    fill={isDark ? '#334155' : '#cbd5e1'}
                    opacity={0.65}
                  />
                )}
              </g>
            );
          })}
        </svg>
      );
    };

    /* -------------------- CAREER EVOLUTION DEDICATED MATRIX VIEW -------------------- */
    const renderEvolutionMatrix = () => (
      <div className="p-5 space-y-5 overflow-y-auto flex-1">
        {/* Explicit Honest Framing Banner */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0d1626] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 max-w-3xl">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Честная граница квалификации: сети ≠ вся профессия DevOps, SRE или Cloud
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Заштрихованная часть шкалы показывает долю навыков вне сетевого трека (Kubernetes, CI/CD, Terraform, SIEM, ПЛК/SCADA). Кликните на любую роль, чтобы открыть разбор, или выделите её маршрут на карте компетенций.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMapMode('core')}
            className="min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Назад к карте компетенций
          </button>
        </div>

        {/* 4 Distinct Structural Categories */}
        <div className="space-y-5">
          {CAREER_CATEGORIES.map((category) => {
            const roles = CAREER_ROLES.filter((r) => r.category === category.id);
            return (
              <div key={category.id} className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="text-sm font-display-academy font-bold text-slate-900 dark:text-slate-100">
                    {category.title}
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {category.subtitle}
                  </span>
                </div>

                <div
                  className={`grid gap-3 ${
                    roles.length === 1
                      ? 'grid-cols-1'
                      : inspectorOpen
                        ? 'grid-cols-1 xl:grid-cols-2'
                        : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
                  }`}
                >
                  {roles.map((role) => {
                    const readiness = computeRoleReadiness(role, masteryByNodeId);
                    const isSelected = selectedRoleId === role.id;
                    const accent = isDark ? role.accentHexDark : role.accentHexLight;
                    return (
                      <div
                        key={role.id}
                        onClick={() => handleToggleRole(role.id)}
                        className={`cursor-pointer rounded-xl border p-4 transition-all bg-white dark:bg-[#0f192d] space-y-3 ${
                          isSelected
                            ? 'ring-1 shadow-sm'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                        }`}
                        style={
                          isSelected
                            ? { borderColor: accent, boxShadow: `0 0 0 1px ${accent}` }
                            : undefined
                        }
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-0.5 min-w-0">
                            <div className="text-[11px] font-mono-tech font-semibold" style={{ color: accent }}>
                              {role.code} · сетевая доля {role.networkWeightPercent}%
                            </div>
                            <div className="text-base font-display-academy font-bold text-slate-900 dark:text-slate-100">
                              {role.title}
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
                              {role.tagline}
                            </p>
                          </div>
                          <span
                            className="font-mono-tech text-sm font-bold shrink-0"
                            style={{ color: accent }}
                          >
                            {readiness.overallProfessionVerifiedPercent}%
                          </span>
                        </div>

                        {renderHonestRoleBar(role, readiness, true)}

                        {role.nonNetworkCoreSkills.length > 0 && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                            <strong className="text-slate-700 dark:text-slate-300">
                              Отдельно вне сетей:{' '}
                            </strong>
                            {role.nonNetworkCoreSkills[0]}
                          </div>
                        )}

                        <div className="pt-1 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleRole(role.id, true);
                            }}
                            className="text-xs font-semibold inline-flex items-center gap-1 hover:underline"
                            style={{ color: accent }}
                          >
                            <span>Показать путь на карте ({role.criticalNodeIds.length} узлов)</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Future Domain Expansion Slot (non-intrusive architectural foresight) */}
        <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/30 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
          <div className="space-y-0.5">
            <div className="font-semibold text-slate-800 dark:text-slate-200">
              Архитектурный резерв масштабирования экосистемы
            </div>
            <div>
              Следующие независимые домены подключаются модульно поверх общих сетевых узлов: <span className="font-mono-tech text-slate-700 dark:text-slate-300">Linux Ops · Cloud & IaC · Kubernetes · SecOps</span>
            </div>
          </div>
          <span className="font-mono-tech text-[11px] text-slate-500">Domain Packs v2</span>
        </div>
      </div>
    );

    /* ---------------------- DESKTOP BLUEPRINT WORKSPACE ---------------------- */
    const renderDesktopWorkspace = () => (
      <div
        className={
          isFullscreen
            ? 'fixed inset-0 z-50 bg-[#f3f5f8] dark:bg-[#0b1220] flex flex-col p-4 gap-3 overflow-hidden'
            : 'space-y-4'
        }
      >
        {/* Compact Fullscreen Header Strip */}
        {isFullscreen && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#111b2e] border border-slate-300/90 dark:border-slate-800 rounded-xl px-4 py-2.5 shrink-0">
            <div className="flex items-center gap-3">
              <span className="font-mono-tech text-xs font-bold text-blue-700 dark:text-sky-400">
                NetOps Academy · Полноэкранная топология
              </span>
              {selectedRole && (
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  · Путь «{selectedRole.title}»
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setInspectorOpen((prev) => !prev)}
                className="min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
              >
                {inspectorOpen ? (
                  <>
                    <PanelRightClose className="w-3.5 h-3.5" />
                    <span>Свернуть инспектор</span>
                  </>
                ) : (
                  <>
                    <PanelRightOpen className="w-3.5 h-3.5" />
                    <span>Инспектор</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="min-h-[34px] px-3 rounded-lg bg-slate-900 dark:bg-sky-400 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Выйти (Esc)</span>
              </button>
            </div>
          </div>
        )}

        {/* PERSONAL PATH SELECTOR BAR (Grouped cleanly: Core → Growth → Spec → Adjacent) */}
        <section
          aria-label="Выбор целевой профессии для выделения персонального пути"
          className="bg-white dark:bg-[#111b2e] border border-slate-300/90 dark:border-slate-800 rounded-xl p-3 space-y-2.5 shrink-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <Compass className="w-4 h-4 text-blue-700 dark:text-sky-400 shrink-0" />
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Персональный путь:
              </span>
              <span className="text-slate-500 dark:text-slate-400 hidden lg:inline">
                выберите базовую, профильную или смежную роль — на карте останутся яркими только критичные узлы
              </span>
            </div>

            {selectedRole && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSupportingNodes((prev) => !prev)}
                  className={`min-h-[30px] px-2.5 rounded-md border text-[11px] font-medium transition-colors inline-flex items-center gap-1.5 ${
                    showSupportingNodes
                      ? 'border-blue-600 dark:border-sky-400 bg-blue-50 dark:bg-sky-950/50 text-blue-800 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  <span>{showSupportingNodes ? 'Смежные показаны' : '+ Смежные узлы'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleRole(null)}
                  className="min-h-[30px] px-2.5 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Сбросить</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => handleToggleRole(null)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                selectedRoleId === null
                  ? 'bg-slate-900 dark:bg-sky-400 text-white dark:text-slate-950 border-slate-900 dark:border-sky-400'
                  : 'bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
              }`}
            >
              Все направления
            </button>

            {CAREER_CATEGORIES.map((cat, catIdx) => {
              const catRoles = CAREER_ROLES.filter((r) => r.category === cat.id);
              return (
                <React.Fragment key={cat.id}>
                  {catIdx > 0 && (
                    <span
                      aria-hidden="true"
                      className="h-5 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 shrink-0"
                    />
                  )}
                  {catRoles.map((role) => {
                    const active = selectedRoleId === role.id;
                    const readiness = computeRoleReadiness(role, masteryByNodeId);
                    const accent = isDark ? role.accentHexDark : role.accentHexLight;
                    return (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => handleToggleRole(role.id)}
                        title={`${role.title} (${role.categoryLabel}) · сетевая доля ${role.networkWeightPercent}%`}
                        className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-all inline-flex items-center gap-1.5 ${
                          active
                            ? 'text-white dark:text-slate-950 shadow-sm'
                            : 'bg-white dark:bg-[#0d1626] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                        }`}
                        style={
                          active
                            ? { backgroundColor: accent, borderColor: accent }
                            : undefined
                        }
                      >
                        <span>{role.shortTitle}</span>
                        <span
                          className={`font-mono-tech text-[10px] ${
                            active ? 'opacity-90' : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {readiness.verifiedCount}/{readiness.totalCritical}
                        </span>
                      </button>
                    );
                  })}
                </React.Fragment>
              );
            })}
          </div>

          {/* Active Personal Route Honest Telemetry Strip */}
          {selectedRole && roleReadiness && (
            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {selectedRole.title}
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  ({selectedRole.categoryLabel})
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <span className="font-mono-tech font-semibold text-emerald-700 dark:text-emerald-400">
                  Сетевая часть: {roleReadiness.verifiedCount}/{roleReadiness.totalCritical} подтверждено
                </span>
                {selectedRole.networkWeightPercent < 100 && (
                  <span className="font-mono-tech text-slate-500 dark:text-slate-400">
                    · +{100 - selectedRole.networkWeightPercent}% навыков вне NetOps
                  </span>
                )}
              </div>

              {roleReadiness.nextRecommendedNode && (
                <button
                  type="button"
                  onClick={() => {
                    if (roleReadiness.nextRecommendedNode!.hasInteractiveCourse) {
                      setIsFullscreen(false);
                      onOpenCourse('ip-addressing');
                    } else {
                      handleSelectNode(roleReadiness.nextRecommendedNode!.id);
                    }
                  }}
                  className="font-semibold inline-flex items-center gap-1 hover:underline"
                  style={{ color: roleAccent }}
                >
                  <span>Следующий узел: {roleReadiness.nextRecommendedNode.shortTitle}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </section>

        {/* Main Split: Expandable Blueprint Stage (8 or 12 cols) + Collapsible Inspector (4 cols) */}
        <div
          className={`grid grid-cols-12 gap-5 items-stretch ${
            isFullscreen ? 'flex-1 min-h-0' : ''
          }`}
        >
          <div
            className={`${
              inspectorOpen ? 'col-span-8' : 'col-span-12'
            } bg-white dark:bg-[#111b2e] border border-slate-300/90 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col min-h-0`}
          >
            {/* Unified Blueprint Toolbar: 3 Independent Modes + Cross-Cutting Lenses + Fit/Zoom + Collapse + Fullscreen */}
            <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#0d1626] flex flex-wrap items-center justify-between gap-2 shrink-0">
              {/* Mode Switcher */}
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'core', label: 'Карта компетенций' },
                    { id: 'evolution', label: 'Эволюция и роли (9)' },
                    { id: 'panorama', label: 'Полная панорама' },
                  ] as Array<{ id: AcademyMapMode; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMapMode(m.id);
                      setZoomMode('fit');
                      setZoomPercent(100);
                    }}
                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      mapMode === m.id
                        ? 'bg-slate-900 dark:bg-sky-400 text-white dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Right Controls: Cross-Cutting Lenses + Zoom/AutoFit + Inspector Toggle + Fullscreen */}
              <div className="flex flex-wrap items-center gap-1.5">
                {mapMode !== 'evolution' && (
                  <>
                    {/* Reimagined Cross-Cutting Companion Lenses */}
                    <button
                      type="button"
                      onClick={() => handleToggleLens('security')}
                      title="Включить сквозной слой безопасности (SEC-X) на всех этапах карты"
                      className={`h-7 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all ${
                        activeLens === 'security'
                          ? 'bg-blue-700 dark:bg-sky-400 text-white dark:text-slate-950 border-blue-700 dark:border-sky-400'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-500'
                      } ${secDimmed ? 'opacity-40' : ''}`}
                    >
                      <Shield className="w-3.5 h-3.5" />
                      <span>Безопасность</span>
                      <span className="font-mono-tech text-[9.5px] opacity-80">
                        {secMastery === 'verified' ? '✓' : secMastery === 'practiced' ? 'П' : '·'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleLens('diagnostics')}
                      title="Включить сквозной слой мониторинга и диагностики (OPS-X) на всех этапах карты"
                      className={`h-7 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all ${
                        activeLens === 'diagnostics'
                          ? 'bg-emerald-700 dark:bg-emerald-400 text-white dark:text-slate-950 border-emerald-700 dark:border-emerald-400'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                      } ${opsDimmed ? 'opacity-40' : ''}`}
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span>Диагностика</span>
                      <span className="font-mono-tech text-[9.5px] opacity-80">
                        {opsMastery === 'verified' ? '✓' : opsMastery === 'practiced' ? 'П' : '·'}
                      </span>
                    </button>

                    <span
                      aria-hidden="true"
                      className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5"
                    />

                    {/* Auto-Fit & Zoom Controls */}
                    <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300">
                      <button
                        type="button"
                        aria-label="Уменьшить масштаб"
                        onClick={() => handleZoomStep(-15)}
                        className="h-7 px-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleAutoFit}
                        title="Автоматически вписать схему целиком"
                        className={`h-7 px-2 border-x border-slate-200 dark:border-slate-700 font-mono-tech text-[10px] font-semibold inline-flex items-center gap-1 ${
                          zoomMode === 'fit'
                            ? 'bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-sky-400'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Scan className="w-3 h-3" />
                        <span>{zoomMode === 'fit' ? 'Вписать' : `${zoomPercent}%`}</span>
                      </button>
                      <button
                        type="button"
                        aria-label="Увеличить масштаб"
                        onClick={() => handleZoomStep(15)}
                        className="h-7 px-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}

                {/* Collapsible Inspector Toggle */}
                {!isFullscreen && (
                  <button
                    type="button"
                    onClick={() => setInspectorOpen((prev) => !prev)}
                    title={inspectorOpen ? 'Свернуть инспектор' : 'Открыть инспектор'}
                    className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                  >
                    {inspectorOpen ? (
                      <PanelRightClose className="w-3.5 h-3.5" />
                    ) : (
                      <>
                        <PanelRightOpen className="w-3.5 h-3.5" />
                        <span>Инспектор</span>
                      </>
                    )}
                  </button>
                )}

                {/* Fullscreen Toggle */}
                {!isFullscreen && (
                  <button
                    type="button"
                    onClick={() => setIsFullscreen(true)}
                    title="Открыть топологию на весь экран"
                    className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Tier Column Headers + Dynamic Cross-Cutting Lens Context Strip */}
            {mapMode !== 'evolution' && (
              <div className="border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/50 dark:bg-[#0c1424] shrink-0">
                <div
                  className={`grid px-4 py-1.5 text-[10px] font-mono-tech text-slate-500 dark:text-slate-400 ${
                    mapMode === 'core' ? 'grid-cols-4' : 'grid-cols-12'
                  }`}
                >
                  {ACADEMY_TIERS.map((tier) => (
                    <span
                      key={tier.id}
                      className={mapMode === 'panorama' ? 'col-span-2' : ''}
                    >
                      {tier.number} · {tier.title}
                    </span>
                  ))}
                  {mapMode === 'panorama' && (
                    <span className="col-span-4 text-right text-blue-700 dark:text-sky-400 font-semibold">
                      05 · Профессиональная эволюция (9 ролей)
                    </span>
                  )}
                </div>

                {/* Active Companion Lens Stage Matrix (Replaces bulky top/bottom SVG rails!) */}
                {activeLens !== 'none' && (
                  <div
                    className={`px-4 py-2 border-t grid grid-cols-4 gap-3 text-[11px] ${
                      activeLens === 'security'
                        ? 'bg-blue-50/70 dark:bg-sky-950/30 border-blue-200/80 dark:border-sky-900/60'
                        : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-900/60'
                    }`}
                  >
                    {ACADEMY_TIERS.map((tier) => (
                      <div key={`lens-${tier.id}`} className="space-y-0.5">
                        <div
                          className={`font-mono-tech text-[10px] font-bold ${
                            activeLens === 'security'
                              ? 'text-blue-800 dark:text-sky-300'
                              : 'text-emerald-800 dark:text-emerald-300'
                          }`}
                        >
                          {activeLens === 'security' ? 'SEC-X' : 'OPS-X'} · Этап {tier.number}
                        </div>
                        <div className="text-slate-700 dark:text-slate-300 leading-snug">
                          {activeLens === 'security' ? tier.securityFocus : tier.diagnosticsFocus}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Main Mode Surface */}
            {mapMode === 'evolution' ? (
              renderEvolutionMatrix()
            ) : (
              <div
                className={`relative flex-1 overflow-auto ${gridBg} p-3 flex ${zoomMode === 'fit' ? 'items-center justify-center' : 'items-start justify-start'} ${
                  isFullscreen ? 'min-h-0' : 'min-h-[460px]'
                }`}
              >
                {mapMode === 'core' ? renderCoreMapSvg() : renderPanoramaSvg()}
              </div>
            )}

            {/* Clean Legend Footer */}
            {mapMode !== 'evolution' && (
              <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0d1626] flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-600 dark:text-slate-400 shrink-0">
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    {selectedRole
                      ? `Подсвечены ${selectedRole.criticalNodeIds.length} критичных узлов роли «${selectedRole.title}»`
                      : mapMode === 'core'
                        ? 'Чистая карта без перегрузки · переключитесь на «Эволюция и роли», чтобы увидеть 9 профессий'
                        : 'Кликните по любому узлу или роли справа · используйте «Вписать» или «На весь экран»'}
                  </span>
                  {mapMode === 'core' && (
                    <button
                      type="button"
                      onClick={() => setMapMode('evolution')}
                      className="font-semibold text-blue-700 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
                    >
                      <span>Эволюция и роли</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 font-mono-tech">
                  <span className="text-emerald-700 dark:text-emerald-400">■ Подтверждено</span>
                  <span className="text-sky-700 dark:text-sky-400">■ Практика</span>
                  <span className="text-amber-700 dark:text-amber-400">⬚ Теория</span>
                  <span className="text-slate-500 dark:text-slate-400">□ Не начато</span>
                </div>
              </div>
            )}
          </div>

          {/* Collapsible Right Inspector */}
          {inspectorOpen && (
            <div className="col-span-4 flex flex-col min-h-0">
              {renderDesktopInspector(roleAccent, inspectedRoles, inspectedMastery)}
            </div>
          )}
        </div>
      </div>
    );

    return (
      <div
        className={`max-w-[1440px] mx-auto ${
          isMobile ? 'px-4 py-4 space-y-4' : 'px-6 lg:px-8 py-6 space-y-5'
        }`}
      >
        {/* Top Academy Header (hidden when fullscreen overlay covers viewport) */}
        {!isFullscreen && (
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tech text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-blue-700 dark:text-sky-400">
                  NetOps Academy
                </span>
                <span aria-hidden="true">/</span>
                <span>18 компетенций · 9 профессий · честная аттестация</span>
              </div>
              <h1
                className={`${
                  isMobile ? 'text-xl' : 'text-2xl lg:text-3xl'
                } font-display-academy font-bold tracking-tight text-slate-900 dark:text-slate-50`}
              >
                Топология развития сетевого инженера
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-xs bg-emerald-600 dark:bg-emerald-400 inline-block" />
                Подтверждено:{' '}
                <strong className="font-mono-tech text-slate-900 dark:text-slate-100">
                  {ecosystemStats.verified}/{ecosystemStats.total}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-xs bg-sky-600 dark:bg-sky-400 inline-block" />
                Практика:{' '}
                <strong className="font-mono-tech text-slate-900 dark:text-slate-100">
                  {ecosystemStats.practiced}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-xs bg-amber-500 dark:bg-amber-400 inline-block" />
                Теория:{' '}
                <strong className="font-mono-tech text-slate-900 dark:text-slate-100">
                  {ecosystemStats.studied}
                </strong>
              </span>
            </div>
          </div>
        )}

        {/* DESKTOP vs MOBILE VIEW */}
        {!isMobile ? (
          renderDesktopWorkspace()
        ) : (
          /* ================================================================== */
          /* MOBILE 390px ADAPTIVE TOPOLOGY & CAREER EVOLUTION                  */
          /* ================================================================== */
          <div className="space-y-4">
            {/* Mobile Primary Mode Switcher: Route vs Careers */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-300/70 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setMobileCatalogTab('route')}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                  mobileCatalogTab === 'route'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Карта маршрута (18)
              </button>
              <button
                type="button"
                onClick={() => setMobileCatalogTab('careers')}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                  mobileCatalogTab === 'careers'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Профессии и рост (9)
              </button>
            </div>

            {mobileCatalogTab === 'route' ? (
              <div className="space-y-4">
                {/* Mobile Personal Path Selector */}
                <div className="bg-white dark:bg-[#111b2e] border border-slate-300/90 dark:border-slate-800 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5 text-blue-700 dark:text-sky-400" />
                      Персональный путь
                    </span>
                    {selectedRole && (
                      <button
                        type="button"
                        onClick={() => handleToggleRole(null)}
                        className="text-[11px] font-semibold text-blue-700 dark:text-sky-400"
                      >
                        Сбросить
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={() => handleToggleRole(null)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border ${
                        selectedRoleId === null
                          ? 'bg-slate-900 dark:bg-sky-400 text-white dark:text-slate-950 border-slate-900 dark:border-sky-400'
                          : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      Все
                    </button>
                    {CAREER_ROLES.map((role) => {
                      const active = selectedRoleId === role.id;
                      const accent = isDark ? role.accentHexDark : role.accentHexLight;
                      return (
                        <button
                          key={role.id}
                          type="button"
                          onClick={() => handleToggleRole(role.id)}
                          className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border ${
                            active
                              ? 'text-white dark:text-slate-950'
                              : 'bg-white dark:bg-[#0d1626] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                          }`}
                          style={
                            active ? { backgroundColor: accent, borderColor: accent } : undefined
                          }
                        >
                          {role.shortTitle}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Role Honest Card on Mobile */}
                {selectedRole && roleReadiness ? (
                  <div className="bg-white dark:bg-[#111b2e] border border-slate-300 dark:border-slate-800 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono-tech">
                      <span className="font-semibold" style={{ color: roleAccent }}>
                        {selectedRole.categoryLabel}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {roleReadiness.overallProfessionVerifiedPercent}% роли
                      </span>
                    </div>
                    <div className="text-base font-display-academy font-bold text-slate-900 dark:text-slate-100">
                      {selectedRole.title}
                    </div>

                    {renderHonestRoleBar(selectedRole, roleReadiness, true)}

                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                      {selectedRole.qualificationBoundaryNote}
                    </p>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setMobileOnlyRolePath((prev) => !prev)}
                        className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200"
                      >
                        {mobileOnlyRolePath ? 'Показать все' : 'Только мой путь'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenCourse('ip-addressing')}
                        className="min-h-[42px] px-3 rounded-lg text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-1"
                        style={{ backgroundColor: roleAccent }}
                      >
                        <span>К NET-05</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-white dark:bg-[#111b2e] border border-slate-300 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-mono-tech">
                      <span className="text-amber-700 dark:text-amber-400 font-semibold">
                        Рекомендуемый узел
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {ipProgress}% · NET-05
                      </span>
                    </div>
                    <div className="text-base font-display-academy font-bold text-slate-900 dark:text-slate-100">
                      IP-адресация
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenCourse('ip-addressing')}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-blue-700 dark:bg-sky-400 text-white dark:text-slate-950 text-sm font-semibold inline-flex items-center justify-center gap-2"
                    >
                      <span>Открыть курс «IP-адресация»</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Mobile Interactive Cross-Cutting Companion Lenses */}
                <div className="space-y-2">
                  <div className="text-[11px] font-mono-tech font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    <span>Сквозные слои (наложите на этапы)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      {
                        lens: 'security' as const,
                        node: securityNode,
                        icon: <Shield className="w-3.5 h-3.5" />,
                        activeCls:
                          'bg-blue-700 dark:bg-sky-400 text-white dark:text-slate-950 border-blue-700 dark:border-sky-400',
                      },
                      {
                        lens: 'diagnostics' as const,
                        node: monitoringNode,
                        icon: <Activity className="w-3.5 h-3.5" />,
                        activeCls:
                          'bg-emerald-700 dark:bg-emerald-400 text-white dark:text-slate-950 border-emerald-700 dark:border-emerald-400',
                      },
                    ].map((item) => {
                      const on = activeLens === item.lens;
                      const st = masteryByNodeId[item.node.id];
                      const dimmed = Boolean(selectedRole) && !isNodeCriticalForRole(item.node.id);
                      return (
                        <button
                          key={item.lens}
                          type="button"
                          onClick={() => handleToggleLens(item.lens)}
                          className={`min-h-[54px] p-3 rounded-xl border text-left transition-all ${
                            on
                              ? item.activeCls
                              : 'bg-white dark:bg-[#111b2e] border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                          } ${dimmed && !on ? 'opacity-35' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10px] font-mono-tech">
                            <span>{item.node.code}</span>
                            {item.icon}
                          </div>
                          <div className="text-xs font-bold mt-1">{item.node.shortTitle}</div>
                          <div className={`text-[10px] font-mono-tech mt-0.5 ${on ? 'opacity-90' : getMasteryTextClass(st)}`}>
                            {masteryLabel(st)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Vertical Connected Metro-Route Topology */}
                <div className="relative pl-5 space-y-2.5">
                  <div
                    className="absolute left-[11px] top-3 bottom-3 w-0.5 bg-slate-300 dark:bg-slate-700"
                    aria-hidden="true"
                  />
                  {regularNodes.map((node) => {
                    const st = masteryByNodeId[node.id];
                    const critical = isNodeCriticalForRole(node.id);
                    const dimmed = Boolean(selectedRole) && !critical;
                    if (mobileOnlyRolePath && dimmed) return null;

                    const expanded = inspectedNode.id === node.id;
                    const rolesCount = getRolesUsingNode(node.id).length;

                    return (
                      <div
                        key={node.id}
                        className={`relative transition-opacity duration-300 ${
                          dimmed ? 'opacity-30' : 'opacity-100'
                        }`}
                      >
                        <span
                          className={`absolute -left-[15px] top-4 w-3 h-3 rounded-full border-2 ${
                            st === 'verified'
                              ? 'bg-emerald-600 border-emerald-600'
                              : st === 'practiced'
                                ? 'bg-sky-600 border-sky-600'
                                : st === 'studied'
                                  ? 'bg-amber-400 border-amber-500'
                                  : selectedRole && critical
                                    ? 'bg-blue-700 dark:bg-sky-400 border-blue-700 dark:border-sky-400'
                                    : 'bg-white dark:bg-[#0b1220] border-slate-400 dark:border-slate-600'
                          }`}
                        />

                        <div
                          className={`bg-white dark:bg-[#111b2e] border rounded-xl overflow-hidden ${
                            selectedRole && critical
                              ? 'border-blue-600/80 dark:border-sky-400/80'
                              : 'border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              node.hasInteractiveCourse
                                ? onOpenCourse('ip-addressing')
                                : onSelectCoursePreview(expanded ? null : node.id)
                            }
                            className="w-full min-h-[58px] p-3.5 text-left flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="font-mono-tech text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                <span>{node.code}</span>
                                <span>·</span>
                                <span className={`font-semibold ${getMasteryTextClass(st)}`}>
                                  {masteryLabel(st)}
                                </span>
                                <span>·</span>
                                <span>{node.accessLabel}</span>
                              </div>
                              <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                                {node.title}
                              </div>
                              {activeLens !== 'none' && (
                                <div
                                  className={`text-[11px] mt-1 leading-snug ${
                                    activeLens === 'security'
                                      ? 'text-blue-700 dark:text-sky-300'
                                      : 'text-emerald-700 dark:text-emerald-300'
                                  }`}
                                >
                                  {activeLens === 'security'
                                    ? `SEC: ${node.securityNote}`
                                    : `OPS: ${node.diagnosticsNote}`}
                                </div>
                              )}
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                          </button>

                          {expanded && !node.hasInteractiveCourse && (
                            <div className="px-3.5 pb-3.5 pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                {node.whyItMatters}
                              </p>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                Задействован в <strong>{rolesCount}</strong> из {CAREER_ROLES.length} ролей
                              </div>
                              <button
                                type="button"
                                onClick={() => onOpenCourse('ip-addressing')}
                                className="w-full min-h-[42px] rounded-lg bg-slate-900 dark:bg-sky-400 text-white dark:text-slate-950 text-xs font-semibold"
                              >
                                Открыть интерактивный NET-05 · IP-адресация
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* Mobile Careers & Honest Evolution Tab */
              <div className="space-y-5">
                <div className="p-3.5 rounded-xl bg-white dark:bg-[#111b2e] border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  <strong className="text-slate-900 dark:text-slate-100">Честный расчёт: </strong>
                  доли сетевых навыков в ролях — демонстрационные оценки модели, а не подтверждённая квалификация или фактическое покрытие учебной программой. DevOps, SRE и Cloud требуют отдельного не-сетевого ядра.
                </div>

                {CAREER_CATEGORIES.map((category) => {
                  const roles = CAREER_ROLES.filter((r) => r.category === category.id);
                  return (
                    <div key={category.id} className="space-y-2.5">
                      <div className="space-y-0.5">
                        <h3 className="text-xs font-mono-tech font-bold uppercase tracking-wide text-blue-700 dark:text-sky-400">
                          {category.title}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {category.subtitle}
                        </p>
                      </div>

                      <div className="space-y-2.5">
                        {roles.map((role) => {
                          const readiness = computeRoleReadiness(role, masteryByNodeId);
                          const accent = isDark ? role.accentHexDark : role.accentHexLight;
                          return (
                            <div
                              key={role.id}
                              className="bg-white dark:bg-[#111b2e] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="text-sm font-display-academy font-bold text-slate-900 dark:text-slate-100">
                                    {role.title}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                    {role.tagline}
                                  </div>
                                </div>
                                <span
                                  className="font-mono-tech text-sm font-bold shrink-0"
                                  style={{ color: accent }}
                                >
                                  {readiness.overallProfessionVerifiedPercent}%
                                </span>
                              </div>

                              {renderHonestRoleBar(role, readiness, true)}

                              {role.nonNetworkCoreSkills.length > 0 && (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                                  <strong className="text-slate-700 dark:text-slate-300">
                                    Вне сетей:{' '}
                                  </strong>
                                  {role.nonNetworkCoreSkills[0]}
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={() => handleToggleRole(role.id, true)}
                                className="w-full min-h-[42px] rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                                style={{ borderColor: accent, color: accent }}
                              >
                                <span>Выделить путь на карте</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  /* -------------------------------------------------------------------------- */
  /* SCREEN 2: COURSE PAGE (Engineering Route Passport)                         */
  /* -------------------------------------------------------------------------- */
  const renderCoursePage = () => (
    <div className={`max-w-6xl mx-auto ${isMobile ? 'px-4 py-5 space-y-5' : 'px-8 py-8 space-y-7'}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigateScreen('catalog')}
          className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Назад к топологии NetOps Academy</span>
        </button>

        <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-xs text-slate-500 dark:text-slate-400">
          <span>NET-03 OSI/TCP-IP</span>
          <ArrowRight className="w-3 h-3" />
          <span className="font-bold text-blue-700 dark:text-sky-400">NET-05 IP-адресация</span>
          <ArrowRight className="w-3 h-3" />
          <span>NET-07 Маршрутизация</span>
        </div>
      </div>

      {/* Passport Banner */}
      <div
        className={`bg-white dark:bg-[#111b2e] border border-slate-300/90 dark:border-slate-800 rounded-xl overflow-hidden grid ${
          isMobile ? 'grid-cols-1' : 'grid-cols-12 items-stretch'
        }`}
      >
        <div className={`${isMobile ? 'p-5' : 'col-span-7 p-7'} flex flex-col justify-between gap-5`}>
          <div className="space-y-2.5">
            <div className="font-mono-tech text-xs text-blue-700 dark:text-sky-400 font-semibold">
              Узел NET-05 · Углублённый · 6 контрольных точек · ~2,5 ч · Статус:{' '}
              {masteryLabel(masteryByNodeId['ip-addressing'])}
            </div>
            <h1 className={`${isMobile ? 'text-2xl' : 'text-3xl lg:text-4xl'} font-display-academy font-bold tracking-tight text-slate-900 dark:text-slate-50`}>
              IP-адресация
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Ключевой узел всех 9 ролей экосистемы: маски CIDR, диапазоны RFC 1918 и APIPA, точный расчёт хостов и автонастройка IPv6 SLAAC.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onStartOrResumeModule(nextIncompleteModule.id)}
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-600 dark:bg-sky-400 dark:hover:bg-sky-300 text-white dark:text-slate-950 text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {completedModuleIds.length > 0
                  ? `Продолжить · Точка ${nextIncompleteModule.index}/6`
                  : 'Запустить маршрут с точки 1'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateScreen('exam')}
              className="min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 whitespace-nowrap"
            >
              Итоговый тест (20 вопр. · 80%)
            </button>
          </div>
        </div>

        <div className={`${isMobile ? 'h-40' : 'col-span-5 min-h-[240px]'} relative bg-slate-900 overflow-hidden`}>
          {!heroImgFailed ? (
            <img
              src={academyHeroImg}
              alt="Сетевой коммутатор и оптические соединения"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-slate-800 flex items-center justify-center">
              <GitBranch className="w-8 h-8 text-sky-400" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-transparent" />
          <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs font-mono-tech text-white">
            <span>Готовность узла NET-05</span>
            <span>{ipProgress}% ({completedModuleIds.length}/6)</span>
          </div>
        </div>
      </div>

      {/* Outcomes + Checkpoints Grid */}
      <div className={`grid gap-6 ${isMobile ? 'grid-cols-1' : 'grid-cols-12 items-start'}`}>
        <div className={`${isMobile ? '' : 'col-span-8'} space-y-3`}>
          <h2 className="text-lg font-display-academy font-bold text-slate-900 dark:text-slate-100">
            Контрольные точки маршрута
          </h2>
          <div className="bg-white dark:bg-[#111b2e] border border-slate-300/90 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
            {IP_ADDRESSING_MODULES.map((mod) => {
              const done = completedModuleIds.includes(mod.id);
              const isNext = mod.id === nextIncompleteModule.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() =>
                    mod.kind === 'exam' ? onNavigateScreen('exam') : onStartOrResumeModule(mod.id)
                  }
                  className="w-full text-left p-4 sm:px-5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex items-start justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span
                      className={`font-mono-tech text-xs font-bold w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                        done
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                          : isNext
                            ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-300'
                            : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      {done ? <Check className="w-4 h-4" /> : `0${mod.index}`}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                        {mod.title}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {mod.lead}
                      </p>
                      <div className="font-mono-tech text-[11px] text-slate-500 dark:text-slate-400">
                        {mod.durationLabel}
                        {mod.resources.length > 0 && ` · ${mod.resources.map((r) => (r.kind === 'trainer' ? 'Стенд' : 'Урок')).join(' + ')}`}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-2" />
                </button>
              );
            })}
          </div>
        </div>

        <aside className={`${isMobile ? '' : 'col-span-4'} space-y-4`}>
          <div className="bg-white dark:bg-[#111b2e] border border-slate-300/90 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Компетенции после аттестации
            </h3>
            <ul className="space-y-2.5">
              {ipCourse.outcomes.map((out) => (
                <li key={out} className="flex items-start gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{out}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white dark:bg-[#111b2e] border border-slate-300/90 dark:border-slate-800 rounded-xl p-5 space-y-2.5">
            <div className="text-xs font-mono-tech text-slate-500 dark:text-slate-400">
              Засчитывается сразу в 9 ролях
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Сетевой инженер · Архитектор · Cloud · DevOps · SRE · NetSec · OT
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Подтверждение узла (≥80%) засчитывается в сетевую часть всех смежных маршрутов без повторной сдачи.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );

  /* -------------------------------------------------------------------------- */
  /* SCREEN 3: 3-ZONE ENGINEERING WORKBENCH PLAYER                              */
  /* -------------------------------------------------------------------------- */
  const renderPlayer = () => {
    const isDone = completedModuleIds.includes(activeModule.id);
    const prevMod = activeIdx > 0 ? IP_ADDRESSING_MODULES[activeIdx - 1] : null;
    const nextMod =
      activeIdx < IP_ADDRESSING_MODULES.length - 1 ? IP_ADDRESSING_MODULES[activeIdx + 1] : null;

    return (
      <div className="min-h-full flex flex-col">
        <div className="bg-white dark:bg-[#111b2e] border-b border-slate-300/80 dark:border-slate-800 px-4 sm:px-6 py-2.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onNavigateScreen('course')}
              className="min-h-[38px] inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>NET-05 · IP-адресация</span>
            </button>
            <div className="font-mono-tech text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
              Точка {activeModule.index}/6 · {ipProgress}%
            </div>
          </div>
        </div>

        <div
          className={`max-w-7xl w-full mx-auto flex-1 ${
            isMobile ? 'px-4 py-4 pb-24 space-y-5' : 'px-6 py-6 grid grid-cols-12 gap-6 items-start'
          }`}
        >
          {!isMobile ? (
            <aside className="col-span-3 sticky top-16 bg-white dark:bg-[#111b2e] border border-slate-300/90 dark:border-slate-800 rounded-xl p-4 space-y-2">
              <div className="text-xs font-mono-tech text-slate-500 dark:text-slate-400 pb-2 border-b border-slate-200 dark:border-slate-800">
                Маршрут NET-05
              </div>
              {IP_ADDRESSING_MODULES.map((m) => {
                const done = completedModuleIds.includes(m.id);
                const active = m.id === activeModule.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      m.kind === 'exam' ? onNavigateScreen('exam') : onSelectModule(m.id)
                    }
                    className={`w-full min-h-[42px] px-3 py-2 rounded-lg text-left text-xs transition-colors flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-blue-700 text-white dark:bg-sky-400 dark:text-slate-950 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-mono-tech mr-1.5">0{m.index}</span>
                      {m.shortTitle}
                    </span>
                    {done && (
                      <Check
                        className={`w-3.5 h-3.5 shrink-0 ${
                          active ? 'text-white dark:text-slate-950' : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </aside>
          ) : (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {IP_ADDRESSING_MODULES.map((m) => {
                const active = m.id === activeModule.id;
                const done = completedModuleIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      m.kind === 'exam' ? onNavigateScreen('exam') : onSelectModule(m.id)
                    }
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-mono-tech font-semibold whitespace-nowrap shrink-0 border ${
                      active
                        ? 'bg-blue-700 dark:bg-sky-400 text-white dark:text-slate-950 border-blue-700 dark:border-sky-400'
                        : done
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                          : 'bg-white dark:bg-[#111b2e] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    0{m.index} · {m.shortTitle}
                  </button>
                );
              })}
            </div>
          )}

          <main className={`${isMobile ? '' : 'col-span-6'} space-y-5`}>
            <div className="bg-white dark:bg-[#111b2e] border border-slate-300/90 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tech text-slate-500 dark:text-slate-400">
                <span>Точка 0{activeModule.index} · {activeModule.durationLabel}</span>
                <span className={isDone ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : ''}>
                  {isDone ? 'Изучено' : 'Активный шаг'}
                </span>
              </div>
              <h1 className="text-2xl font-display-academy font-bold text-slate-900 dark:text-slate-50">
                {activeModule.title}
              </h1>
              <p className="text-sm sm:text-base font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
                {activeModule.keyIdea}
              </p>
              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                {activeModule.paragraphs.map((p) => (
                  <p key={p} className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {p}
                  </p>
                ))}
              </div>
            </div>

            {activeModule.visualizerMode && (
              <SubnetBitVisualizer
                mode={activeModule.visualizerMode}
                concept="academy"
                isMobile={isMobile}
              />
            )}

            <div className="bg-amber-50/70 dark:bg-amber-950/25 border border-amber-300/70 dark:border-amber-800/70 rounded-xl p-4 space-y-1">
              <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                Контрольное правило инженера
              </div>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {activeModule.practicalRule}
              </p>
            </div>

            {!isMobile && (
              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  disabled={!prevMod}
                  onClick={() => prevMod && onSelectModule(prevMod.id)}
                  className="min-h-[42px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-35 inline-flex items-center gap-1.5"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Предыдущая</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleModuleComplete(activeModule.id)}
                  className="min-h-[42px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  {isDone ? 'Снять отметку' : 'Отметить пройденной'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isDone) onToggleModuleComplete(activeModule.id);
                    if (!nextMod || nextMod.kind === 'exam') onNavigateScreen('exam');
                    else onSelectModule(nextMod.id);
                  }}
                  className="min-h-[42px] px-5 rounded-lg bg-blue-700 hover:bg-blue-600 dark:bg-sky-400 dark:hover:bg-sky-300 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <span>{!nextMod || nextMod.kind === 'exam' ? 'К аттестации' : 'Следующая точка'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </main>

          <aside className={`${isMobile ? '' : 'col-span-3 sticky top-16'} space-y-4`}>
            <div className="bg-white dark:bg-[#111b2e] border border-slate-300/90 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <div className="text-xs font-mono-tech font-semibold text-slate-500 dark:text-slate-400">
                Ресурсы NetOps (без дублирования)
              </div>
              {activeModule.resources.length > 0 ? (
                <div className="space-y-2">
                  {activeModule.resources.map((res) => {
                    const done = completedResourceIds.includes(res.resourceId);
                    return (
                      <button
                        key={res.resourceId}
                        type="button"
                        onClick={() => onOpenExternalResource(res.resourceId, activeModule.id)}
                        className="w-full text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-600 dark:hover:border-sky-400 transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-sky-400">
                            {res.kind === 'trainer' ? (
                              <Cpu className="w-3.5 h-3.5" />
                            ) : (
                              <BookOpen className="w-3.5 h-3.5" />
                            )}
                            {res.kind === 'trainer' ? 'Стенд' : 'Урок'}
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                        </div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {res.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {done ? 'Выполнено · открыть снова' : 'Вернётесь прямо к этой точке'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Для этой точки внешние уроки не требуются — переходите к итоговому тестированию.
                </p>
              )}
            </div>

            <div className="bg-white dark:bg-[#111b2e] border border-slate-300/90 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono-tech text-slate-500 dark:text-slate-400">
                <span>Шпаргалка CIDR</span>
                <span>IPv4</span>
              </div>
              <table className="w-full font-mono-tech text-xs">
                <thead>
                  <tr className="text-slate-400 dark:text-slate-500 border-b border-slate-200 dark:border-slate-800 text-left">
                    <th className="py-1 font-medium">Преф.</th>
                    <th className="py-1 font-medium">4-й окт.</th>
                    <th className="py-1 font-medium text-right">Хосты</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-800 dark:text-slate-200">
                  {CIDR_QUICK_REF.map((r) => (
                    <tr key={r.prefix}>
                      <td className="py-1 font-semibold text-blue-700 dark:text-sky-400">{r.prefix}</td>
                      <td className="py-1">{r.mask}</td>
                      <td className="py-1 text-right">{r.hosts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </aside>
        </div>

        {isMobile && (
          <div className="sticky bottom-0 z-10 bg-white/95 dark:bg-[#111b2e]/95 backdrop-blur-md border-t border-slate-300 dark:border-slate-800 px-3 py-2.5 flex items-center gap-2">
            <button
              type="button"
              disabled={!prevMod}
              onClick={() => prevMod && onSelectModule(prevMod.id)}
              aria-label="Предыдущая точка"
              className="min-h-[44px] min-w-[44px] rounded-lg border border-slate-300 dark:border-slate-700 flex items-center justify-center disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onToggleModuleComplete(activeModule.id)}
              className="min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold whitespace-nowrap"
            >
              {isDone ? 'Изучено' : 'Отметить'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isDone) onToggleModuleComplete(activeModule.id);
                if (!nextMod || nextMod.kind === 'exam') onNavigateScreen('exam');
                else onSelectModule(nextMod.id);
              }}
              className="flex-1 min-h-[44px] px-3 rounded-lg bg-blue-700 dark:bg-sky-400 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <span>{!nextMod || nextMod.kind === 'exam' ? 'К тесту' : 'Далее'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  /* -------------------------------------------------------------------------- */
  /* SCREEN 4: EXAM & NODE VERIFICATION                                         */
  /* -------------------------------------------------------------------------- */
  const renderExam = () => (
    <div className={`max-w-5xl mx-auto ${isMobile ? 'px-4 py-5' : 'px-8 py-8'} space-y-6`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigateScreen('course')}
          className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>К паспорту NET-05</span>
        </button>
        <span className="font-mono-tech text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
          <Compass className="w-3.5 h-3.5" />
          Аттестация NET-05 → подтверждение в профиле всех 9 ролей
        </span>
      </div>

      <FinalExamWidget
        concept="academy"
        isMobile={isMobile}
        examMode={examMode}
        examAnswers={examAnswers}
        examSubmitted={examSubmitted}
        onChangeExamMode={onChangeExamMode}
        onAnswerQuestion={onAnswerExamQuestion}
        onSubmitExam={onSubmitExam}
        onResetExam={onResetExam}
        onRepeatModule={(modId) => onStartOrResumeModule(modId)}
        onOpenExternalResource={onOpenExternalResource}
        onGoToNextCourse={() => {
          onSelectCoursePreview('routing');
          onNavigateScreen('catalog');
        }}
        onBackToCourse={() => onNavigateScreen('player')}
      />
    </div>
  );

  return (
    <div className="min-h-full bg-[#f3f5f8] dark:bg-[#0b1220] text-slate-900 dark:text-slate-100 transition-colors">
      {screen === 'catalog' && renderCatalog()}
      {screen === 'course' && renderCoursePage()}
      {screen === 'player' && renderPlayer()}
      {screen === 'exam' && renderExam()}
    </div>
  );
};
