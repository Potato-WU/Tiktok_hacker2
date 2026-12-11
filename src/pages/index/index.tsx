/**
 * 样式强约束（兴趣卡落地页主应用）：
 * 布局、间距、字号、圆角、阴影、颜色等静态视觉优先使用 TailwindCSS className；
 * 内联 style 仅用于运行时动态值（多层物理爆炸位移、3D 等轴测图层间距、缩放与透明度）。
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Text, View } from '@tarojs/components';
import Taro, { useLoad } from '@tarojs/taro';
import {
  Box,
  Compass,
  Cpu,
  Layers,
  Lock,
  RefreshCw,
  Send,
  Sliders,
  Sparkles,
  Unlock,
} from '@open-dy/lucide-taro';
import { Button } from '@open-dy/vibecoding-sdk-taro/ui/button';
import { Input } from '@open-dy/vibecoding-sdk-taro/ui/input';
import { Slider } from '@open-dy/vibecoding-sdk-taro/ui/slider';
import { CustomNavSpace } from '@/components/custom-nav-space';
import {
  INITIAL_CURATED_EXHIBITS,
  type BlueprintExhibit,
  type BlueprintLayer,
  type DisassemblyMode,
} from '@/constants/curated-exhibits';
import {
  AI_EXPLODED_MODELS,
  resolveAiModelKey,
  type AiVisualModelKey,
} from '@/constants/ai-exploded-models';
import { computePartStyle, type ExhibitImageKey } from '@/constants/exploded-layers';
import { Network } from '@/network';

interface CustomBlueprintResult {
  id: string;
  code: string;
  name: string;
  subtitle: string;
  archetype?: string;
  sourceQuery?: string;
  imageUrl?: string;
  visualModelKey?: AiVisualModelKey | null;
  mode: DisassemblyMode;
  partCount: number;
  complexity: string;
  metrics?: {
    precision: number;
    absurdity: number;
    repairability: number;
  };
  summary: string;
  layers: BlueprintLayer[];
  easterEggTitle: string;
  easterEggNote: string;
  generatedAt: string;
}

interface ActiveWorkbenchItem {
  kind: 'curated' | 'ai';
  id: string;
  code: string;
  name: string;
  subtitle: string;
  archetype?: string;
  imageKey?: ExhibitImageKey;
  visualModelKey?: AiVisualModelKey | null;
  imageUrl: string;
  partCount: number;
  complexity: string;
  metrics?: {
    precision: number;
    absurdity: number;
    repairability: number;
  };
  summary: string;
  layers: BlueprintLayer[];
  easterEggTitle: string;
  easterEggNote: string;
  sourceObjectName?: string;
}

const LANDING_STAGE_WIDTH = 312;
const LANDING_STAGE_HEIGHT = 234;
const LANDING_STAGE_SCALE = LANDING_STAGE_WIDTH / 800; // 0.39

const INSPIRATION_CHIPS = [
  '一只橘猫',
  '早八大学生',
  '机械手表',
  '深夜烧烤摊',
  '周末的两天',
];

const RANDOM_POOL = [
  '一只橘猫',
  '早八大学生',
  '机械手表',
  '深夜烧烤摊',
  '周末的两天',
  '胶片相机',
  '游戏手柄',
  '黑胶唱片机',
  '机械键盘',
  '磁带随身听',
  '宇航头盔',
  '冰美式',
];

const SCAN_STEPS = [
  '[1/4] 激光扫描对象外形轮廓…',
  '[2/4] 逆向推演五层材质与结构…',
  '[3/4] 计算 Z 轴爆炸间距与比重…',
  '[4/4] 封存 90% 深度隐藏彩蛋…',
];

const DEPTH_PRESETS = [
  { label: '0% 封装', value: 0 },
  { label: '50% 透视', value: 50 },
  { label: '100% 全炸', value: 100 },
];

const CAMERA_ANGLES: Array<{ id: 'iso' | 'front' | 'top'; label: string }> = [
  { id: 'iso', label: '等轴测' },
  { id: 'front', label: '正视剖面' },
  { id: 'top', label: '高空俯瞰' },
];

const FALLBACK_GEOMETRIES: Array<'shell' | 'matrix' | 'ring' | 'core' | 'chassis'> = [
  'shell',
  'matrix',
  'ring',
  'core',
  'chassis',
];

function triggerHaptic(): void {
  try {
    const res = Taro.vibrateShort({
      success: () => {},
      fail: () => {},
    }) as unknown as Promise<unknown> | undefined;
    if (res && typeof res.catch === 'function') {
      res.catch(() => {});
    }
  } catch {
    // ignore unsupported environments
  }
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const val = Taro.getStorageSync(key);
    if (val !== undefined && val !== null && val !== '') {
      return val as T;
    }
  } catch {
    // ignore missing storage key
  }
  return fallback;
}

function writeStorage(key: string, value: unknown): void {
  try {
    Taro.setStorageSync(key, value);
  } catch {
    // ignore storage write error
  }
}

function parseWeightPercent(raw: string): number {
  const num = Number.parseFloat(String(raw).replace('%', '').trim());
  if (Number.isFinite(num) && num > 0) {
    return Math.max(8, Math.min(65, num));
  }
  return 20;
}

function getCuratorRank(eggCount: number, aiCount: number): string {
  if (eggCount >= 4 || aiCount >= 3) return '首席拆解官';
  if (eggCount >= 2 || aiCount >= 1) return '精密结构师';
  return '见习拆解员';
}

function getStageStatusText(depth: number): string {
  if (depth >= 90) return '全层炸开';
  if (depth >= 35) return '半层透视';
  return '整机封装';
}

export default function Index() {
  const mountedRef = useRef(true);
  const demoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrubTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scanTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const aiCacheRef = useRef<Record<string, CustomBlueprintResult>>({});

  const [exhibits, setExhibits] = useState<BlueprintExhibit[]>(
    INITIAL_CURATED_EXHIBITS,
  );
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState('');

  const [selectedCuratedId, setSelectedCuratedId] = useState('mechanical-keyboard');
  const [customArchive, setCustomArchive] = useState<CustomBlueprintResult[]>([]);
  const [selectedCustomId, setSelectedCustomId] = useState<string | null>(null);

  const [mode, setMode] = useState<DisassemblyMode>('science');
  const [depth, setDepth] = useState(65);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [selectedLayerIndex, setSelectedLayerIndex] = useState(1);
  const [manualLayerFocus, setManualLayerFocus] = useState(false);
  const [aiCameraAngle, setAiCameraAngle] = useState<'iso' | 'front' | 'top'>('iso');
  const [discoveredEggs, setDiscoveredEggs] = useState<string[]>([]);

  const [inputObject, setInputObject] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [scanStepIdx, setScanStepIdx] = useState(0);
  const [aiError, setAiError] = useState('');

  const clearTimers = useCallback(() => {
    if (demoTimerRef.current) {
      clearTimeout(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    if (scrubTimerRef.current) {
      clearTimeout(scrubTimerRef.current);
      scrubTimerRef.current = null;
    }
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
  }, []);

  const triggerOpeningExplosion = useCallback(
    (targetDepth: number) => {
      if (demoTimerRef.current) {
        clearTimeout(demoTimerRef.current);
        demoTimerRef.current = null;
      }
      setIsScrubbing(false);
      setManualLayerFocus(false);
      setDepth(0);
      demoTimerRef.current = setTimeout(() => {
        if (!mountedRef.current) return;
        setDepth(targetDepth);
        demoTimerRef.current = null;
      }, 220);
    },
    [],
  );

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      clearTimers();
    };
  }, [clearTimers]);

  const fetchCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError('');
    try {
      const res = await Network.request<{
        success?: boolean;
        data?: { exhibits?: BlueprintExhibit[] };
      }>({
        url: '/api/blueprint/catalog',
        method: 'GET',
      });
      const list = res?.data?.data?.exhibits;
      if (res?.data?.success && Array.isArray(list) && list.length > 0) {
        setExhibits(list);
        setSelectedCuratedId((prev) =>
          list.some((item) => item.id === prev) ? prev : list[0].id,
        );
      } else {
        setCatalogError('馆藏蓝图清单加载异常，请点击重试');
      }
    } catch {
      setCatalogError('无法连接蓝图档案馆，请检查网络后重试');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useLoad(() => {
    const savedCtx = readStorage<{ exhibitId?: string; mode?: DisassemblyMode } | null>(
      'wanwu_card_ctx_v1',
      null,
    );
    if (savedCtx?.exhibitId) {
      setSelectedCuratedId(savedCtx.exhibitId);
    }
    if (savedCtx?.mode === 'science' || savedCtx?.mode === 'absurd') {
      setMode(savedCtx.mode);
    }

    const savedArchive = readStorage<CustomBlueprintResult[]>(
      'wanwu_ai_archive_v1',
      [],
    );
    if (Array.isArray(savedArchive) && savedArchive.length > 0) {
      const valid = savedArchive
        .filter((item) => item && typeof item.id === 'string' && Array.isArray(item.layers))
        .slice(0, 12);
      if (valid.length > 0) {
        const hydrated = valid.map((item) => ({
          ...item,
          visualModelKey:
            item.visualModelKey ??
            resolveAiModelKey(item.sourceQuery ?? item.name, item.archetype, item.subtitle),
        }));
        setCustomArchive(hydrated);
        for (const item of hydrated) {
          const nameKey = `${item.name.trim().toLowerCase()}::${item.mode}`;
          aiCacheRef.current[nameKey] = item;
          if (item.sourceQuery) {
            const queryKey = `${item.sourceQuery.trim().toLowerCase()}::${item.mode}`;
            aiCacheRef.current[queryKey] = item;
          }
        }
      }
    }

    const savedEggs = readStorage<string[]>('wanwu_eggs_v1', []);
    if (Array.isArray(savedEggs)) {
      setDiscoveredEggs(savedEggs.filter((x): x is string => typeof x === 'string'));
    }

    void fetchCatalog();
  });

  const handleSliderDepth = useCallback((nextVal: number) => {
    if (demoTimerRef.current) {
      clearTimeout(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    const clamped = Math.max(0, Math.min(100, Math.round(nextVal)));
    setIsScrubbing(true);
    setManualLayerFocus(false);
    setDepth(clamped);
    if (scrubTimerRef.current) {
      clearTimeout(scrubTimerRef.current);
    }
    scrubTimerRef.current = setTimeout(() => {
      if (mountedRef.current) {
        setIsScrubbing(false);
      }
    }, 140);
  }, []);

  const handleSnapDepth = useCallback((targetVal: number) => {
    if (demoTimerRef.current) {
      clearTimeout(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    if (scrubTimerRef.current) {
      clearTimeout(scrubTimerRef.current);
      scrubTimerRef.current = null;
    }
    setIsScrubbing(false);
    setManualLayerFocus(false);
    setDepth(targetVal);
    triggerHaptic();
  }, []);

  const applyAiBlueprintResult = useCallback(
    (blueprint: CustomBlueprintResult) => {
      setCustomArchive((prev) => {
        const deduped = prev.filter(
          (item) => !(item.name === blueprint.name && item.mode === blueprint.mode),
        );
        const next = [blueprint, ...deduped].slice(0, 12);
        writeStorage('wanwu_ai_archive_v1', next);
        return next;
      });
      setSelectedCustomId(blueprint.id);
      setMode(blueprint.mode);
      setSelectedLayerIndex(0);
      triggerOpeningExplosion(85);
      triggerHaptic();
    },
    [triggerOpeningExplosion],
  );

  const handleDisassemble = useCallback(
    async (targetName?: string, targetMode?: DisassemblyMode) => {
      const objectName = (targetName ?? inputObject).trim();
      const activeMode = targetMode ?? mode;
      if (!objectName) {
        setAiError('请先输入一个物品或脑洞概念，例如“一只橘猫”');
        return;
      }
      if (aiLoading) return;

      setInputObject(objectName);
      setAiError('');

      const cacheKey = `${objectName.toLowerCase()}::${activeMode}`;
      const cached = aiCacheRef.current[cacheKey];
      if (cached) {
        applyAiBlueprintResult(cached);
        return;
      }

      setAiLoading(true);
      setScanStepIdx(0);
      if (scanTimerRef.current) {
        clearInterval(scanTimerRef.current);
      }
      scanTimerRef.current = setInterval(() => {
        if (!mountedRef.current) return;
        setScanStepIdx((prev) => (prev + 1) % SCAN_STEPS.length);
      }, 1300);

      try {
        const res = await Network.request<{
          success?: boolean;
          data?: CustomBlueprintResult;
          message?: string;
        }>({
          url: '/api/blueprint/disassemble',
          method: 'POST',
          timeout: 55000,
          data: {
            objectName,
            mode: activeMode,
          },
        });

        const payload = res?.data;
        if (payload?.success && payload.data) {
          const rawBlueprint = payload.data;
          const matchedModel =
            resolveAiModelKey(
              objectName,
              rawBlueprint.name,
              rawBlueprint.subtitle,
            ) ?? resolveAiModelKey(rawBlueprint.archetype);
          const blueprint: CustomBlueprintResult = {
            ...rawBlueprint,
            sourceQuery: objectName,
            imageUrl: rawBlueprint.imageUrl ?? '',
            visualModelKey: matchedModel,
          };
          aiCacheRef.current[cacheKey] = blueprint;
          applyAiBlueprintResult(blueprint);
        } else {
          setAiError(payload?.message || 'AI 蓝图推导未返回有效结果，请重试');
        }
      } catch {
        setAiError('AI 蓝图引擎请求超时或连接异常，请稍后再试');
      } finally {
        if (scanTimerRef.current) {
          clearInterval(scanTimerRef.current);
          scanTimerRef.current = null;
        }
        setAiLoading(false);
      }
    },
    [aiLoading, applyAiBlueprintResult, inputObject, mode],
  );

  const handleRandomSurprise = useCallback(() => {
    if (aiLoading) return;
    const visited = new Set(customArchive.map((item) => item.name));
    const candidates = RANDOM_POOL.filter((item) => !visited.has(item));
    const pool = candidates.length > 0 ? candidates : RANDOM_POOL;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    triggerHaptic();
    void handleDisassemble(pick, mode);
  }, [aiLoading, customArchive, handleDisassemble, mode]);

  const activeCustom = selectedCustomId
    ? customArchive.find((item) => item.id === selectedCustomId) ?? null
    : null;

  const activeCurated =
    exhibits.find((item) => item.id === selectedCuratedId) ?? exhibits[0] ?? null;

  const activeItem: ActiveWorkbenchItem | null = activeCustom
    ? {
        kind: 'ai',
        id: activeCustom.id,
        code: activeCustom.code,
        name: activeCustom.name,
        subtitle: activeCustom.subtitle,
        archetype: activeCustom.archetype,
        visualModelKey:
          activeCustom.visualModelKey ??
          resolveAiModelKey(
            activeCustom.sourceQuery ?? activeCustom.name,
            activeCustom.archetype,
            activeCustom.subtitle,
          ),
        imageUrl: activeCustom.imageUrl ?? '',
        partCount: activeCustom.partCount,
        complexity: activeCustom.complexity,
        metrics: activeCustom.metrics,
        summary: activeCustom.summary,
        layers: activeCustom.layers,
        easterEggTitle: activeCustom.easterEggTitle,
        easterEggNote: activeCustom.easterEggNote,
        sourceObjectName: activeCustom.sourceQuery || activeCustom.name,
      }
    : activeCurated
      ? {
          kind: 'curated',
          id: activeCurated.id,
          code: activeCurated.code,
          name: activeCurated.name,
          subtitle: activeCurated.subtitle,
          imageKey: activeCurated.imageKey,
          imageUrl: activeCurated.imageUrl,
          partCount: activeCurated.partCount,
          complexity: activeCurated.complexity,
          summary:
            mode === 'absurd'
              ? activeCurated.absurdSummary
              : activeCurated.scienceSummary,
          layers:
            mode === 'absurd'
              ? activeCurated.absurdLayers
              : activeCurated.scienceLayers,
          easterEggTitle: activeCurated.easterEggTitle,
          easterEggNote: activeCurated.easterEggNote,
        }
      : null;

  const activeItemId = activeItem?.id ?? '';
  useEffect(() => {
    if (!activeItemId || depth < 90) return;
    setDiscoveredEggs((prev) => {
      if (prev.includes(activeItemId)) return prev;
      const next = [...prev, activeItemId];
      writeStorage('wanwu_eggs_v1', next);
      triggerHaptic();
      try {
        const toastRes = Taro.showToast({
          title: '已解锁隐藏彩蛋',
          icon: 'none',
          duration: 1400,
        }) as unknown as Promise<unknown> | undefined;
        if (toastRes && typeof toastRes.catch === 'function') {
          toastRes.catch(() => {});
        }
      } catch {
        // ignore toast error
      }
      return next;
    });
  }, [activeItemId, depth]);

  const curatorRank = getCuratorRank(discoveredEggs.length, customArchive.length);

  const isEggUnlocked = depth >= 90;
  const pRatio = Math.max(0, Math.min(1, depth / 100));
  const layerGapPx = Math.round(pRatio * 14);
  const spriteMotionClass = isScrubbing
    ? 'exploded-sprite-scrubbing'
    : 'exploded-sprite-transition';

  const renderExplodedSpriteStage = (
    item: ActiveWorkbenchItem,
    modelKey: AiVisualModelKey,
  ) => {
    const cfg = AI_EXPLODED_MODELS[modelKey];
    if (!cfg) return null;

    const axisLeftPx = Math.round(cfg.axisXRatio * LANDING_STAGE_WIDTH);
    const axisOpacity = pRatio > 0.04 ? Number((pRatio * 0.72).toFixed(3)) : 0;
    const axisScaleY = (0.16 + 0.84 * pRatio).toFixed(3);
    const ringScale = (0.78 + pRatio * 0.24).toFixed(3);
    const ringOpacity = (0.72 - pRatio * 0.34).toFixed(3);
    const seenPins = new Set<number>();

    return (
      <View className="blueprint-stage-bg relative mt-3 flex flex-col items-center justify-center overflow-hidden rounded-xl border border-[#38E8FF]/30 px-2 pb-10 pt-9">
        {/* Corner optical reticles */}
        <View className="pointer-events-none absolute left-2 top-2 h-2.5 w-2.5 border-l-2 border-t-2 border-[#38E8FF]" />
        <View className="pointer-events-none absolute right-2 top-2 h-2.5 w-2.5 border-r-2 border-t-2 border-[#38E8FF]" />
        <View className="pointer-events-none absolute bottom-2 left-2 h-2.5 w-2.5 border-b-2 border-l-2 border-[#38E8FF]" />
        <View className="pointer-events-none absolute bottom-2 right-2 h-2.5 w-2.5 border-b-2 border-r-2 border-[#38E8FF]" />

        {/* Telemetry HUD row */}
        <View className="absolute left-3.5 right-3.5 top-2.5 z-20 flex flex-row items-center justify-between gap-2">
          <View className="flex shrink-0 flex-row items-center gap-1.5 whitespace-nowrap rounded border border-[#38E8FF]/35 bg-[#071628]/90 px-2 py-0.5">
            <Text className="whitespace-nowrap text-xs font-bold text-[#38E8FF]">
              {`DEPTH ${depth}%`}
            </Text>
            <Text className="whitespace-nowrap text-xs text-[#8AB8DA]">
              {`Z +${Math.round(depth * 0.42)}mm`}
            </Text>
          </View>
          <View
            className={`shrink-0 whitespace-nowrap rounded border px-2 py-0.5 ${
              isEggUnlocked
                ? 'border-[#FFB347]/70 bg-[#FFB347]/15'
                : 'border-[#38E8FF]/40 bg-[#38E8FF]/10'
            }`}
          >
            <Text
              className={`whitespace-nowrap text-xs font-semibold ${
                isEggUnlocked ? 'text-[#FFB347]' : 'text-[#A8E8FF]'
              }`}
            >
              {getStageStatusText(depth)}
            </Text>
          </View>
        </View>

        {/* True multi-layer assembly/explosion canvas (312x234) */}
        <View
          className="relative shrink-0"
          style={{
            width: `${LANDING_STAGE_WIDTH}px`,
            height: `${LANDING_STAGE_HEIGHT}px`,
          }}
        >
          {/* Floor optical spotlight (no pill border) */}
          <View
            className={`absolute bottom-1 left-8 right-8 h-5 ${spriteMotionClass}`}
            style={{
              backgroundImage:
                'radial-gradient(ellipse at center, rgba(56, 232, 255, 0.24) 0%, rgba(56, 232, 255, 0) 72%)',
              opacity: Number(ringOpacity),
              transform: `scale(${ringScale})`,
            }}
          />

          {/* Vertical dashed explosion guide axis */}
          <View
            className={`absolute bottom-4 top-3 w-[1px] border-l border-dashed border-[#38E8FF]/60 ${spriteMotionClass}`}
            style={{
              left: `${axisLeftPx}px`,
              opacity: axisOpacity,
              transform: `scaleY(${axisScaleY})`,
            }}
          />

          {/* Exploding transparent component sprites */}
          {cfg.parts.map((part) => {
            const st = computePartStyle(
              part,
              depth,
              LANDING_STAGE_SCALE,
              selectedLayerIndex,
              manualLayerFocus,
            );
            return (
              <Image
                key={`landing-${part.id}`}
                src={part.url}
                mode="aspectFit"
                className={`absolute ${spriteMotionClass}`}
                style={{
                  left: st.left,
                  top: st.top,
                  width: st.width,
                  height: st.height,
                  zIndex: st.zIndex,
                  opacity: st.opacity,
                  transform: st.transform,
                }}
                onClick={() => {
                  const targetLayer =
                    part.coversLayers && part.coversLayers.includes(selectedLayerIndex)
                      ? selectedLayerIndex
                      : part.layerIndex;
                  const togglingOff =
                    manualLayerFocus && selectedLayerIndex === targetLayer;
                  setManualLayerFocus(!togglingOff);
                  setSelectedLayerIndex(targetLayer);
                  triggerHaptic();
                }}
              />
            );
          })}

          {/* Synced GPU-tracked layer callout pins */}
          {cfg.parts.map((part) => {
            if (!part.calloutCode || seenPins.has(part.layerIndex)) return null;
            seenPins.add(part.layerIndex);
            const st = computePartStyle(
              part,
              depth,
              LANDING_STAGE_SCALE,
              selectedLayerIndex,
              manualLayerFocus,
            );
            const pinOpacity = depth >= 22 ? Math.min(1, (depth - 22) / 26) : 0;
            const activePin =
              manualLayerFocus &&
              (part.coversLayers
                ? part.coversLayers.includes(selectedLayerIndex)
                : selectedLayerIndex === part.layerIndex);
            const pinText =
              activePin &&
              part.coversLayers &&
              selectedLayerIndex !== part.layerIndex
                ? `L${selectedLayerIndex + 1}`
                : part.calloutCode;
            return (
              <View
                key={`lpin-${part.id}`}
                className={`absolute left-0 top-0 z-20 flex h-5 items-center justify-center rounded border px-1.5 ${spriteMotionClass} ${
                  activePin
                    ? 'border-[#38E8FF] bg-[#38E8FF]'
                    : 'border-[#38E8FF]/60 bg-[#071628]/90'
                }`}
                style={{
                  opacity: Number(pinOpacity.toFixed(2)),
                  transform: `translate(${st.pinLeftPx.toFixed(1)}px, ${st.pinTopPx.toFixed(1)}px)`,
                }}
                onClick={() => {
                  const targetLayer =
                    part.coversLayers && part.coversLayers.includes(selectedLayerIndex)
                      ? selectedLayerIndex
                      : part.layerIndex;
                  const togglingOff =
                    manualLayerFocus && selectedLayerIndex === targetLayer;
                  setManualLayerFocus(!togglingOff);
                  setSelectedLayerIndex(targetLayer);
                  triggerHaptic();
                }}
              >
                <Text
                  className={`text-xs font-bold ${
                    activePin ? 'text-[#061423]' : 'text-[#38E8FF]'
                  }`}
                >
                  {pinText}
                </Text>
              </View>
            );
          })}

          {/* Stage content closes cleanly above bottom HUD bar */}
        </View>

        {/* Bottom HUD footer row (outside sprite/pin viewport to prevent overlap) */}
        {item.kind === 'ai' || depth >= 90 ? (
          <View className="absolute bottom-2.5 left-3.5 right-3.5 z-20 flex flex-row items-center justify-between gap-2">
            {item.kind === 'ai' ? (
              <View className="pointer-events-none shrink-0 rounded border border-[#FFB347]/45 bg-[#071628]/90 px-2 py-0.5">
                <Text className="whitespace-nowrap text-xs font-semibold text-[#FFB347]">
                  AI 实物 3D 渲染
                </Text>
              </View>
            ) : (
              <View />
            )}
            {depth >= 90 ? (
              <View
                className="flex h-5 shrink-0 items-center justify-center rounded-full border border-[#FFB347] bg-[#261A06]/95 px-2.5"
                onClick={() => setManualLayerFocus(false)}
              >
                <Text className="whitespace-nowrap text-xs font-bold text-[#FFB347]">
                  ★ 彩蛋已解锁
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  const renderAiGeneratedImageStage = (item: ActiveWorkbenchItem) => {
    const imgScale = (1 + pRatio * 0.08).toFixed(3);
    const activeLayer = item.layers[selectedLayerIndex] ?? item.layers[0];
    return (
      <View className="blueprint-stage-bg relative mt-3 flex flex-col items-center justify-center overflow-hidden rounded-xl border border-[#38E8FF]/30 px-2 pb-2 pt-8">
        <View className="pointer-events-none absolute left-2 top-2 h-2.5 w-2.5 border-l-2 border-t-2 border-[#38E8FF]" />
        <View className="pointer-events-none absolute right-2 top-2 h-2.5 w-2.5 border-r-2 border-t-2 border-[#38E8FF]" />
        <View className="pointer-events-none absolute bottom-2 left-2 h-2.5 w-2.5 border-b-2 border-l-2 border-[#38E8FF]" />
        <View className="pointer-events-none absolute bottom-2 right-2 h-2.5 w-2.5 border-b-2 border-r-2 border-[#38E8FF]" />

        <View className="absolute left-3.5 right-3.5 top-2.5 z-20 flex flex-row items-center justify-between gap-2">
          <View className="flex shrink-0 flex-row items-center gap-1.5 whitespace-nowrap rounded border border-[#38E8FF]/35 bg-[#071628]/90 px-2 py-0.5">
            <Text className="whitespace-nowrap text-xs font-bold text-[#38E8FF]">
              {`DEPTH ${depth}%`}
            </Text>
            <Text className="whitespace-nowrap text-xs text-[#8AB8DA]">
              {`Z +${Math.round(depth * 0.42)}mm`}
            </Text>
          </View>
          <View className="shrink-0 whitespace-nowrap rounded border border-[#FFB347]/55 bg-[#FFB347]/15 px-2 py-0.5">
            <Text className="whitespace-nowrap text-xs font-semibold text-[#FFB347]">
              AI 实时实物渲染
            </Text>
          </View>
        </View>

        <View
          className="relative shrink-0 overflow-hidden rounded-lg"
          style={{
            width: `${LANDING_STAGE_WIDTH}px`,
            height: `${LANDING_STAGE_HEIGHT}px`,
          }}
        >
          <Image
            src={item.imageUrl}
            mode="aspectFill"
            className="h-full w-full transition-transform duration-300"
            style={{ transform: `scale(${imgScale})` }}
          />
          {activeLayer ? (
            <View className="pointer-events-none absolute bottom-2 left-2 right-2 rounded border border-[#38E8FF]/40 bg-[#071628]/85 px-2.5 py-1">
              <Text className="block truncate text-xs font-semibold text-[#38E8FF]">
                {`${activeLayer.layerCode} · ${activeLayer.partName}（${activeLayer.materialSpec}）`}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    );
  };

  const renderAiIsometricExplodedStage = (item: ActiveWorkbenchItem) => {
    const stepPx = 9 + pRatio * 24;
    const totalSpan = (item.layers.length - 1) * stepPx;
    const topStartPx = Math.max(40, 114 - totalSpan / 2);

    return (
      <View className="blueprint-stage-bg relative mt-3 h-[296px] overflow-hidden rounded-xl border border-[#38E8FF]/30 p-3">
        <View className="pointer-events-none absolute left-2 top-2 h-2.5 w-2.5 border-l-2 border-t-2 border-[#38E8FF]" />
        <View className="pointer-events-none absolute right-2 top-2 h-2.5 w-2.5 border-r-2 border-t-2 border-[#38E8FF]" />
        <View className="pointer-events-none absolute bottom-2 left-2 h-2.5 w-2.5 border-b-2 border-l-2 border-[#38E8FF]" />
        <View className="pointer-events-none absolute bottom-2 right-2 h-2.5 w-2.5 border-b-2 border-r-2 border-[#38E8FF]" />

        <View className="relative z-20 flex flex-row items-center justify-between gap-2 px-1">
          <View className="flex shrink-0 flex-row items-center gap-1.5 whitespace-nowrap">
            <Box size={14} color="#FFB347" />
            <Text className="whitespace-nowrap text-xs font-semibold text-[#FFB347]">
              AI 3D 推演堆栈
            </Text>
          </View>
          <View className="flex shrink-0 flex-row items-center gap-1.5 whitespace-nowrap rounded border border-[#38E8FF]/35 bg-[#071628]/90 px-2 py-0.5">
            <Text className="whitespace-nowrap text-xs font-bold text-[#38E8FF]">
              {`DEPTH ${depth}%`}
            </Text>
            <Text className="whitespace-nowrap text-xs text-[#8AB8DA]">
              {`Z +${Math.round(depth * 0.42)}mm`}
            </Text>
          </View>
        </View>

        {/* Central vertical dashed laser axis */}
        <View
          className={`absolute bottom-11 left-1/2 top-10 w-[1px] -translate-x-1/2 border-l border-dashed border-[#38E8FF]/60 ${spriteMotionClass}`}
          style={{
            opacity: Number((0.18 + 0.68 * pRatio).toFixed(2)),
            transform: `scaleY(${(0.32 + 0.68 * pRatio).toFixed(3)})`,
          }}
        />

        {/* Floor optical spotlight */}
        <View
          className="absolute bottom-8 left-1/2 h-8 w-36 -translate-x-1/2"
          style={{
            backgroundImage:
              'radial-gradient(ellipse at center, rgba(56, 232, 255, 0.24) 0%, rgba(56, 232, 255, 0) 72%)',
            opacity: Number((0.75 - 0.3 * pRatio).toFixed(2)),
          }}
        />

        {/* 5 isometric exploding hologram blueprint slabs */}
        {item.layers.map((layer, idx) => {
          const isFocused = selectedLayerIndex === idx;
          const isAmber = layer.accent === 'amber';
          const plateY = topStartPx + idx * stepPx;
          const zOrd = isFocused ? item.layers.length + 5 : item.layers.length - idx + 2;
          const labelOnLeft = idx % 2 === 0;
          const plateScale = isFocused ? 1.09 : 1.0;
          const rowOpacity = manualLayerFocus && !isFocused ? 0.42 : 1;
          const geom = layer.geometryType ?? FALLBACK_GEOMETRIES[idx % FALLBACK_GEOMETRIES.length];
          const slabSizeClass =
            geom === 'shell'
              ? 'h-[46px] w-[74px]'
              : geom === 'matrix'
                ? 'h-[46px] w-[68px]'
                : geom === 'ring'
                  ? 'h-[46px] w-[70px]'
                  : geom === 'core'
                    ? 'h-[44px] w-[62px]'
                    : 'h-[48px] w-[78px]';
          const slabBorder = isAmber
            ? 'border-[#FFB347] bg-[#FFB347]/22 border-b-[3px]'
            : 'border-[#38E8FF] bg-[#38E8FF]/18 border-b-[3px]';
          const slabTransform =
            aiCameraAngle === 'front'
              ? `perspective(680px) rotateX(18deg) rotateZ(0deg) scale(${plateScale})`
              : aiCameraAngle === 'top'
                ? `perspective(680px) rotateX(68deg) rotateZ(-45deg) scale(${plateScale})`
                : `perspective(680px) rotateX(56deg) rotateZ(-30deg) scale(${plateScale})`;
          const shortTitle = `${layer.layerCode} ${(layer.shortLabel || layer.partName).slice(0, 5)}`;

          return (
            <View
              key={`iso-${layer.id}`}
              className={`absolute left-0 right-0 flex flex-row items-center justify-center ${spriteMotionClass}`}
              style={{
                top: '0px',
                zIndex: zOrd,
                opacity: rowOpacity,
                transform: `translateY(${plateY.toFixed(1)}px)`,
              }}
              onClick={() => {
                const togglingOff = manualLayerFocus && selectedLayerIndex === idx;
                setManualLayerFocus(!togglingOff);
                setSelectedLayerIndex(idx);
                triggerHaptic();
              }}
            >
              {/* Left callout */}
              <View
                className={`mr-1 flex w-[108px] flex-row justify-end ${spriteMotionClass}`}
                style={{
                  opacity: labelOnLeft
                    ? Number((0.42 + 0.58 * pRatio).toFixed(2))
                    : 0,
                }}
              >
                {labelOnLeft ? (
                  <View
                    className={`max-w-full rounded border px-1.5 py-0.5 ${
                      isFocused
                        ? 'border-[#38E8FF] bg-[#0B2A48]'
                        : 'border-[#38E8FF]/35 bg-[#071628]/90'
                    }`}
                  >
                    <Text className="block truncate text-xs font-bold text-[#38E8FF]">
                      {shortTitle}
                    </Text>
                    <Text className="block truncate text-xs text-[#8AB8DA]">
                      {layer.weightRatio}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Center geometry-varied tilted slab */}
              <View
                className={`${slabSizeClass} rounded-md border ${slabBorder} ${spriteMotionClass}`}
                style={{
                  transform: slabTransform,
                }}
              >
                <View className="flex h-full w-full items-center justify-center">
                  {geom === 'ring' ? (
                    <View
                      className={`h-6 w-6 rounded-full border-2 ${
                        isAmber ? 'border-[#FFB347]/80' : 'border-[#38E8FF]/80'
                      }`}
                    />
                  ) : geom === 'core' ? (
                    <View
                      className={`h-4 w-4 rotate-45 border-2 ${
                        isAmber ? 'border-[#FFB347]/85 bg-[#FFB347]/20' : 'border-[#38E8FF]/85 bg-[#38E8FF]/20'
                      }`}
                    />
                  ) : geom === 'matrix' ? (
                    <View className="flex flex-row gap-1">
                      <View className={`h-3 w-2.5 rounded-sm border ${isAmber ? 'border-[#FFB347]/80' : 'border-[#38E8FF]/80'}`} />
                      <View className={`h-3 w-2.5 rounded-sm border ${isAmber ? 'border-[#FFB347]/80' : 'border-[#38E8FF]/80'}`} />
                      <View className={`h-3 w-2.5 rounded-sm border ${isAmber ? 'border-[#FFB347]/80' : 'border-[#38E8FF]/80'}`} />
                    </View>
                  ) : geom === 'shell' ? (
                    <View
                      className={`h-2 w-12 rounded-full border ${
                        isAmber ? 'border-[#FFB347]/80 bg-[#FFB347]/20' : 'border-[#38E8FF]/80 bg-[#38E8FF]/20'
                      }`}
                    />
                  ) : (
                    <View
                      className={`h-6 w-14 rounded-sm border-2 ${
                        isAmber ? 'border-[#FFB347]/75' : 'border-[#38E8FF]/75'
                      }`}
                    />
                  )}
                </View>
              </View>

              {/* Right callout */}
              <View
                className={`ml-1 flex w-[108px] flex-row justify-start ${spriteMotionClass}`}
                style={{
                  opacity: !labelOnLeft
                    ? Number((0.42 + 0.58 * pRatio).toFixed(2))
                    : 0,
                }}
              >
                {!labelOnLeft ? (
                  <View
                    className={`max-w-full rounded border px-1.5 py-0.5 ${
                      isFocused
                        ? 'border-[#FFB347] bg-[#241D0E]'
                        : 'border-[#FFB347]/40 bg-[#071628]/90'
                    }`}
                  >
                    <Text className="block truncate text-xs font-bold text-[#FFB347]">
                      {shortTitle}
                    </Text>
                    <Text className="block truncate text-xs text-[#C4E0F5]">
                      {layer.weightRatio}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}

        {/* Bottom-left camera angle switcher */}
        <View className="absolute bottom-2.5 left-3 z-20 flex flex-row items-center gap-1 rounded-md border border-[#38E8FF]/30 bg-[#071628]/90 p-0.5">
          {CAMERA_ANGLES.map((cam) => {
            const active = aiCameraAngle === cam.id;
            return (
              <View
                key={cam.id}
                className={`rounded px-1.5 py-0.5 ${
                  active ? 'bg-[#38E8FF] text-[#061423]' : 'bg-transparent'
                }`}
                onClick={() => {
                  setAiCameraAngle(cam.id);
                  triggerHaptic();
                }}
              >
                <Text
                  className={`whitespace-nowrap text-xs font-semibold ${
                    active ? 'text-[#061423]' : 'text-[#8AB8DA]'
                  }`}
                >
                  {cam.label}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Bottom-right 90%+ Easter egg beacon */}
        {depth >= 90 ? (
          <View
            className="absolute bottom-2.5 right-3 z-20 flex h-6 items-center justify-center rounded-full border border-[#FFB347] bg-[#261A06]/95 px-2"
            onClick={() => {
              setManualLayerFocus(false);
              triggerHaptic();
            }}
          >
            <Text className="whitespace-nowrap text-xs font-bold text-[#FFB347]">
              ★ 彩蛋已解锁
            </Text>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View className="blueprint-theme flex min-h-screen flex-col bg-[#071524] text-[#ECF7FF]">
      <View className="border-b border-[#38E8FF]/20 bg-[#081A2E] px-4 pb-5 pt-2">
        <CustomNavSpace />

        <View className="mt-2 flex flex-row items-center justify-between gap-2">
          <View className="flex min-w-0 flex-1 flex-row items-center gap-2">
            <View className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#38E8FF]/40 bg-[#0D2742]">
              <Compass size={18} color="#38E8FF" />
            </View>
            <View className="flex min-w-0 flex-col">
              <Text className="text-lg font-bold leading-6 text-[#ECF7FF]">
                万物拆解博物馆
              </Text>
              <Text className="text-xs leading-4 text-[#8AB8DA]">
                EXPLODED VIEW STUDIO
              </Text>
            </View>
          </View>

          <View className="shrink-0 whitespace-nowrap rounded-md border border-[#FFB347]/45 bg-[#FFB347]/15 px-2.5 py-1">
            <Text className="whitespace-nowrap text-xs font-semibold text-[#FFB347]">
              AI 引擎在线
            </Text>
          </View>
        </View>

        <View className="mt-2.5 flex flex-row items-center justify-between gap-2 rounded-lg border border-[#38E8FF]/20 bg-[#061423]/90 px-3 py-1.5">
          <View className="flex flex-row items-center gap-1.5">
            <Compass size={13} color="#FFB347" />
            <Text className="text-xs font-semibold text-[#FFB347]">
              {`馆长职级 · ${curatorRank}`}
            </Text>
          </View>
          <Text className="text-xs text-[#8AB8DA]">
            {`彩蛋 ${discoveredEggs.length} · 档案 ${customArchive.length}`}
          </Text>
        </View>

        <View className="mt-3 rounded-xl border border-[#38E8FF]/25 bg-[#0A2036] p-3.5">
          <View className="flex flex-row items-center justify-between gap-2">
            <View className="flex flex-row items-center gap-1.5">
              <Sparkles size={15} color="#38E8FF" />
              <Text className="text-sm font-semibold text-[#ECF7FF]">
                输入任意万物，AI 一键炸开五层构造
              </Text>
            </View>
          </View>

          <View className="mt-3 flex flex-row gap-2">
            <View
              className={`flex flex-1 flex-row items-center justify-center gap-1.5 rounded-lg border py-2 ${
                mode === 'science'
                  ? 'border-[#38E8FF] bg-[#38E8FF]/20'
                  : 'border-[#38E8FF]/20 bg-[#08182A]'
              }`}
              onClick={() => {
                setMode('science');
                if (activeCustom && activeCustom.mode !== 'science') {
                  void handleDisassemble(activeCustom.name, 'science');
                }
              }}
            >
              <Cpu size={14} color={mode === 'science' ? '#38E8FF' : '#8AB8DA'} />
              <Text
                className={`text-xs font-semibold ${
                  mode === 'science' ? 'text-[#38E8FF]' : 'text-[#8AB8DA]'
                }`}
              >
                硬核科普模式
              </Text>
            </View>

            <View
              className={`flex flex-1 flex-row items-center justify-center gap-1.5 rounded-lg border py-2 ${
                mode === 'absurd'
                  ? 'border-[#FFB347] bg-[#FFB347]/20'
                  : 'border-[#38E8FF]/20 bg-[#08182A]'
              }`}
              onClick={() => {
                setMode('absurd');
                if (activeCustom && activeCustom.mode !== 'absurd') {
                  void handleDisassemble(activeCustom.name, 'absurd');
                }
              }}
            >
              <Layers size={14} color={mode === 'absurd' ? '#FFB347' : '#8AB8DA'} />
              <Text
                className={`text-xs font-semibold ${
                  mode === 'absurd' ? 'text-[#FFB347]' : 'text-[#8AB8DA]'
                }`}
              >
                荒诞解构模式
              </Text>
            </View>
          </View>

          <View className="mt-3 flex flex-row items-center gap-2">
            <Input
              value={inputObject}
              maxlength={30}
              placeholder="输入万物或脑洞，如橘猫"
              placeholderClass="text-[#6E9EC2]"
              className="h-10 flex-1 rounded-lg border border-[#38E8FF]/30 bg-[#061322] px-3 text-sm text-[#ECF7FF]"
              onInput={(e) => setInputObject(e.detail.value)}
              onConfirm={() => {
                void handleDisassemble();
              }}
            />
            <Button
              disabled={aiLoading}
              className="flex h-10 flex-row items-center justify-center gap-1 rounded-lg bg-[#38E8FF] px-4 text-xs font-bold text-[#061423]"
              onClick={() => {
                if (!aiLoading) {
                  void handleDisassemble();
                }
              }}
            >
              <Send size={13} color="#061423" />
              <Text className="text-xs font-bold text-[#061423]">
                {aiLoading ? '拆解中' : 'AI 拆解'}
              </Text>
            </Button>
          </View>

          <View className="mt-2.5 flex flex-row flex-wrap gap-1.5">
            {INSPIRATION_CHIPS.map((chip) => (
              <View
                key={chip}
                className="rounded-full border border-[#38E8FF]/25 bg-[#0C243D] px-2.5 py-1"
                onClick={() => {
                  void handleDisassemble(chip, mode);
                }}
              >
                <Text className="text-xs text-[#A8E8FF]">{chip}</Text>
              </View>
            ))}
            <View
              className="flex flex-row items-center gap-1 rounded-full border border-[#FFB347]/55 bg-[#FFB347]/15 px-2.5 py-1"
              onClick={handleRandomSurprise}
            >
              <Sparkles size={11} color="#FFB347" />
              <Text className="text-xs font-semibold text-[#FFB347]">随机一物</Text>
            </View>
          </View>

          {aiLoading ? (
            <View className="mt-3 flex flex-col gap-2 rounded-lg border border-[#38E8FF]/40 bg-[#061423] p-3">
              <View className="flex flex-row items-center justify-between gap-2">
                <View className="flex flex-row items-center gap-1.5">
                  <RefreshCw size={14} color="#38E8FF" />
                  <Text className="text-xs font-semibold text-[#38E8FF]">
                    {SCAN_STEPS[scanStepIdx]}
                  </Text>
                </View>
                <Text className="text-xs font-bold text-[#FFB347]">
                  {`${(scanStepIdx + 1) * 25}%`}
                </Text>
              </View>
              <View className="h-1.5 w-full overflow-hidden rounded-full bg-[#0C243D]">
                <View
                  className="h-full rounded-full bg-[#38E8FF] transition-all duration-300"
                  style={{ width: `${(scanStepIdx + 1) * 25}%` }}
                />
              </View>
            </View>
          ) : null}

          {aiError ? (
            <View className="mt-3 flex flex-row items-center justify-between gap-2 rounded-lg border border-[#FF5C7A]/50 bg-[#FF5C7A]/15 px-3 py-2">
              <Text className="flex-1 text-xs text-[#FFB8C5]">{aiError}</Text>
              <Text
                className="text-xs font-semibold text-[#38E8FF]"
                onClick={() => {
                  void handleDisassemble();
                }}
              >
                重试
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View className="flex flex-col gap-5 px-4 py-5">
        {catalogLoading && !activeItem ? (
          <View className="rounded-xl border border-[#38E8FF]/20 bg-[#0A2036] p-6 text-center">
            <Text className="text-sm text-[#8AB8DA]">正在调取蓝图档案…</Text>
          </View>
        ) : null}

        {catalogError && !activeItem ? (
          <View className="flex flex-col items-center gap-3 rounded-xl border border-[#FF5C7A]/40 bg-[#FF5C7A]/10 p-5">
            <Text className="text-sm text-[#FFB8C5]">{catalogError}</Text>
            <Button
              className="rounded-full bg-[#38E8FF] px-5 py-1.5 text-xs font-bold text-[#061423]"
              onClick={() => {
                void fetchCatalog();
              }}
            >
              重新加载档案
            </Button>
          </View>
        ) : null}

        {activeItem ? (
          <View className="flex flex-col gap-4">
            <View className="rounded-xl border border-[#38E8FF]/30 bg-[#0A2036] p-4">
              <View className="flex flex-row items-start justify-between gap-2">
                <View className="flex flex-1 flex-col gap-1">
                  <View className="flex flex-row items-center gap-2">
                    <Text className="rounded bg-[#38E8FF]/20 px-1.5 py-0.5 text-xs font-bold text-[#38E8FF]">
                      {activeItem.code}
                    </Text>
                    <Text className="text-xs text-[#FFB347]">
                      {`复杂度 ${activeItem.complexity}`}
                    </Text>
                  </View>
                  <Text className="text-xl font-bold text-[#ECF7FF]">
                    {activeItem.name}
                  </Text>
                  <Text className="text-xs text-[#8AB8DA]">
                    {activeItem.subtitle}
                  </Text>
                </View>

                <View className="rounded-lg border border-[#38E8FF]/25 bg-[#061423] px-2.5 py-1.5 text-right">
                  <Text className="block text-xs text-[#8AB8DA]">精密零件</Text>
                  <Text className="block text-base font-bold text-[#38E8FF]">
                    {`${activeItem.partCount}`}
                  </Text>
                </View>
              </View>

              {activeItem.kind === 'curated'
                ? renderExplodedSpriteStage(
                    activeItem,
                    activeItem.imageKey ?? 'keyboard',
                  )
                : activeItem.visualModelKey
                  ? renderExplodedSpriteStage(
                      activeItem,
                      activeItem.visualModelKey,
                    )
                  : activeItem.imageUrl
                    ? renderAiGeneratedImageStage(activeItem)
                    : renderAiIsometricExplodedStage(activeItem)}

              <Text className="mt-3 text-sm leading-5 text-[#C4E0F5]">
                {activeItem.summary}
              </Text>

              {activeItem.kind === 'ai' && activeItem.metrics ? (
                <View className="mt-3 rounded-lg border border-[#38E8FF]/20 bg-[#061423] p-2.5">
                  <View className="mb-2 flex flex-row items-center justify-between gap-2">
                    <Text className="text-xs font-semibold text-[#A8E8FF]">
                      AI 结构工程评估
                    </Text>
                    {activeItem.archetype ? (
                      <Text className="rounded border border-[#FFB347]/45 bg-[#FFB347]/15 px-1.5 py-0.5 text-xs font-semibold text-[#FFB347]">
                        {activeItem.archetype}
                      </Text>
                    ) : null}
                  </View>
                  <View className="grid grid-cols-3 gap-2">
                    {[
                      {
                        label: '精密度',
                        val: activeItem.metrics.precision,
                        color: 'bg-[#38E8FF]',
                        text: 'text-[#38E8FF]',
                      },
                      {
                        label: '脑洞值',
                        val: activeItem.metrics.absurdity,
                        color: 'bg-[#FFB347]',
                        text: 'text-[#FFB347]',
                      },
                      {
                        label: '可修度',
                        val: activeItem.metrics.repairability,
                        color: 'bg-[#2DE2A0]',
                        text: 'text-[#2DE2A0]',
                      },
                    ].map((metric) => (
                      <View key={metric.label} className="flex flex-col gap-1">
                        <View className="flex flex-row items-center justify-between">
                          <Text className="text-xs text-[#8AB8DA]">
                            {metric.label}
                          </Text>
                          <Text className={`text-xs font-bold ${metric.text}`}>
                            {`${metric.val}`}
                          </Text>
                        </View>
                        <View className="h-1.5 w-full overflow-hidden rounded-full bg-[#0C243D]">
                          <View
                            className={`h-full rounded-full ${metric.color}`}
                            style={{ width: `${metric.val}%` }}
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              <View className="mt-3 rounded-lg border border-[#38E8FF]/20 bg-[#061423] p-2.5">
                <View className="mb-1.5 flex flex-row items-center justify-between">
                  <Text className="text-xs font-semibold text-[#ECF7FF]">
                    五层配重分布
                  </Text>
                  <Text className="text-xs text-[#8AB8DA]">
                    {`${activeItem.layers[selectedLayerIndex]?.layerCode ?? 'L1'} · ${activeItem.layers[selectedLayerIndex]?.weightRatio ?? ''}`}
                  </Text>
                </View>
                <View className="flex h-2.5 w-full flex-row gap-1 overflow-hidden rounded-full bg-[#0A2036] p-0.5">
                  {activeItem.layers.map((layer, idx) => {
                    const w = parseWeightPercent(layer.weightRatio);
                    const active = selectedLayerIndex === idx;
                    const barColor =
                      layer.accent === 'amber'
                        ? active
                          ? 'bg-[#FFB347]'
                          : 'bg-[#FFB347]/50'
                        : layer.accent === 'ice'
                          ? active
                            ? 'bg-[#A8E8FF]'
                            : 'bg-[#A8E8FF]/45'
                          : active
                            ? 'bg-[#38E8FF]'
                            : 'bg-[#38E8FF]/45';
                    return (
                      <View
                        key={`wbar-${layer.id}`}
                        className={`h-full rounded-full ${barColor}`}
                        style={{ flex: w }}
                        onClick={() => {
                          setSelectedLayerIndex(idx);
                          setManualLayerFocus(true);
                          triggerHaptic();
                        }}
                      />
                    );
                  })}
                </View>
              </View>

              <View className="mt-4 rounded-lg border border-[#38E8FF]/20 bg-[#061423] p-3">
                <View className="flex flex-row items-center justify-between gap-2">
                  <View className="flex flex-row items-center gap-1.5">
                    <Sliders size={14} color="#38E8FF" />
                    <Text className="text-xs font-semibold text-[#ECF7FF]">
                      炸裂深度控制台
                    </Text>
                  </View>
                  <View className="flex flex-row items-center gap-2">
                    <Text className="text-sm font-bold text-[#FFB347]">
                      {`${depth}%`}
                    </Text>
                    <View
                      className={`rounded border px-2 py-0.5 ${
                        depth >= 50
                          ? 'border-[#38E8FF]/60 bg-[#38E8FF]/15'
                          : 'border-[#38E8FF] bg-[#38E8FF]'
                      }`}
                      onClick={() => handleSnapDepth(depth >= 50 ? 0 : 100)}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          depth >= 50 ? 'text-[#38E8FF]' : 'text-[#061423]'
                        }`}
                      >
                        {depth >= 50 ? '一键合拢' : '一键炸开'}
                      </Text>
                    </View>
                  </View>
                </View>

                <View className="mt-2 py-1">
                  <Slider
                    min={0}
                    max={100}
                    step={2}
                    value={[depth]}
                    onValueChange={(vals) => handleSliderDepth(vals[0] ?? 0)}
                  />
                </View>

                <View className="mt-1.5 flex flex-row gap-2">
                  {DEPTH_PRESETS.map((preset) => {
                    const active = Math.abs(depth - preset.value) <= 5;
                    return (
                      <View
                        key={preset.label}
                        className={`flex-1 rounded-md border py-1 text-center ${
                          active
                            ? 'border-[#38E8FF] bg-[#38E8FF]/20'
                            : 'border-[#38E8FF]/20 bg-[#0A2036]'
                        }`}
                        onClick={() => handleSnapDepth(preset.value)}
                      >
                        <Text
                          className={`text-xs font-medium ${
                            active ? 'text-[#38E8FF]' : 'text-[#8AB8DA]'
                          }`}
                        >
                          {preset.label}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>

            <View className="flex flex-col">
              <View className="mb-2 flex flex-row items-center justify-between px-1">
                <Text className="text-sm font-bold text-[#ECF7FF]">
                  五层工业爆炸结构清单
                </Text>
                <Text className="text-xs text-[#8AB8DA]">点击任意层高亮透视</Text>
              </View>

              <View className="flex flex-col">
                {activeItem.layers.map((layer, index) => {
                  const isExpanded = selectedLayerIndex === index;
                  const badgeTone =
                    layer.accent === 'amber'
                      ? 'border-[#FFB347]/60 bg-[#FFB347]/20 text-[#FFB347]'
                      : 'border-[#38E8FF]/60 bg-[#38E8FF]/20 text-[#38E8FF]';

                  return (
                    <View
                      key={layer.id}
                      style={{ marginTop: index === 0 ? '0px' : `${6 + layerGapPx}px` }}
                      className={`rounded-xl border p-3.5 transition-all duration-200 ${
                        isExpanded
                          ? 'border-[#38E8FF]/70 bg-[#0D2742]'
                          : 'border-[#38E8FF]/20 bg-[#0A1E33]'
                      }`}
                      onClick={() => {
                        setSelectedLayerIndex(index);
                        setManualLayerFocus(true);
                        triggerHaptic();
                      }}
                    >
                      <View className="flex flex-row items-center justify-between gap-2">
                        <View className="flex flex-1 flex-row items-center gap-2">
                          <Text
                            className={`rounded border px-1.5 py-0.5 text-xs font-bold ${badgeTone}`}
                          >
                            {layer.layerCode}
                          </Text>
                          <Text className="flex-1 text-sm font-semibold text-[#ECF7FF]">
                            {layer.partName}
                          </Text>
                        </View>
                        <Text className="text-xs font-semibold text-[#8AB8DA]">
                          {`占比 ${layer.weightRatio}`}
                        </Text>
                      </View>

                      <Text className="mt-1.5 text-xs text-[#A8E8FF]">
                        {layer.materialSpec}
                      </Text>

                      {isExpanded ? (
                        <View className="mt-2.5 flex flex-col gap-2 border-t border-[#38E8FF]/15 pt-2.5">
                          <Text className="text-xs leading-5 text-[#C4E0F5]">
                            {layer.functionDesc}
                          </Text>
                          <View className="rounded-lg border border-[#FFB347]/35 bg-[#FFB347]/10 px-2.5 py-2">
                            <Text className="text-xs leading-5 text-[#FFD28A]">
                              {`工程师批注：${layer.engineerNote}`}
                            </Text>
                          </View>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </View>

            <View
              className={`rounded-xl border p-4 ${
                isEggUnlocked
                  ? 'border-[#FFB347]/70 bg-[#FFB347]/15'
                  : 'border-[#38E8FF]/20 bg-[#091B2E]'
              }`}
            >
              <View className="flex flex-row items-center gap-2">
                {isEggUnlocked ? (
                  <Unlock size={16} color="#FFB347" />
                ) : (
                  <Lock size={16} color="#8AB8DA" />
                )}
                <Text
                  className={`text-sm font-bold ${
                    isEggUnlocked ? 'text-[#FFB347]' : 'text-[#8AB8DA]'
                  }`}
                >
                  {isEggUnlocked
                    ? activeItem.easterEggTitle
                    : '隐藏彩蛋零件 · 需将炸裂深度拉至 90% 解锁'}
                </Text>
              </View>
              <Text className="mt-2 text-xs leading-5 text-[#C4E0F5]">
                {isEggUnlocked
                  ? activeItem.easterEggNote
                  : '继续拖动上方蓝图深度滑块或点击「100% 全炸」，即可显露工程师藏在最深处的秘密细节。'}
              </Text>
            </View>
          </View>
        ) : null}

        {customArchive.length > 0 ? (
          <View className="flex flex-col gap-2.5">
            <Text className="px-1 text-sm font-bold text-[#ECF7FF]">
              本次 AI 拆解实验档案
            </Text>
            <View className="grid grid-cols-2 gap-2.5">
              {customArchive.map((item) => {
                const selected = activeCustom?.id === item.id;
                return (
                  <View
                    key={item.id}
                    className={`rounded-xl border p-3 ${
                      selected
                        ? 'border-[#FFB347] bg-[#FFB347]/15'
                        : 'border-[#38E8FF]/20 bg-[#0A1E33]'
                    }`}
                    onClick={() => {
                      setSelectedCustomId(item.id);
                      setMode(item.mode);
                      setSelectedLayerIndex(0);
                      triggerOpeningExplosion(85);
                      triggerHaptic();
                    }}
                  >
                    <Text className="block text-xs font-bold text-[#FFB347]">
                      {`${item.code} · ${item.mode === 'absurd' ? '荒诞' : '科普'}`}
                    </Text>
                    <Text className="mt-1 block text-sm font-semibold text-[#ECF7FF]">
                      {item.name}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {exhibits.length > 0 ? (
          <View className="flex flex-col gap-2.5 pb-6">
            <Text className="px-1 text-sm font-bold text-[#ECF7FF]">
              馆藏经典展品库
            </Text>
            <View className="grid grid-cols-2 gap-2.5">
              {exhibits.map((item) => {
                const selected = !activeCustom && activeCurated?.id === item.id;
                return (
                  <View
                    key={item.id}
                    className={`flex flex-col overflow-hidden rounded-xl border ${
                      selected
                        ? 'border-[#38E8FF] bg-[#0F2C4A]'
                        : 'border-[#38E8FF]/20 bg-[#0A1E33]'
                    }`}
                    onClick={() => {
                      setSelectedCustomId(null);
                      setSelectedCuratedId(item.id);
                      setSelectedLayerIndex(0);
                      triggerOpeningExplosion(72);
                      triggerHaptic();
                    }}
                  >
                    {item.imageUrl ? (
                      <Image
                        src={item.imageUrl}
                        mode="aspectFill"
                        className="h-24 w-full bg-[#05101E]"
                      />
                    ) : (
                      <View className="flex h-24 w-full items-center justify-center bg-[#05101E]">
                        <Box size={24} color="#38E8FF" />
                      </View>
                    )}
                    <View className="p-2.5">
                      <Text className="block text-xs font-bold text-[#38E8FF]">
                        {item.code}
                      </Text>
                      <Text className="mt-0.5 block truncate text-xs font-semibold text-[#ECF7FF]">
                        {item.name}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}
