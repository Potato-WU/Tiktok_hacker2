import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Slider, Text, View } from '@tarojs/components';
import { useCardTaro, useLoad, useReady } from '@tarojs/taro';
import {
  computePartStyle,
  EXPLODED_EXHIBITS,
} from '@/constants/exploded-layers';
import {
  extractOpenCardLoadData,
  fetchCardData,
  resolveCardData,
  type BlueprintExhibit,
  type BlueprintLayer,
  type CardData,
  type DisassemblyMode,
  type OpenCardLoadData,
} from '@/services/card-data';
import './index.css';

type BoundingRectResult = {
  height?: number;
  width?: number;
};

type SelectorQueryChain = {
  select(selector: string): {
    boundingClientRect(): unknown;
  };
  exec(cb: (res: unknown[]) => void): void;
};

const STANDARD_STAGE_WIDTH = 240;
const STANDARD_STAGE_HEIGHT = 180;
const STANDARD_STAGE_SCALE = STANDARD_STAGE_WIDTH / 800; // 0.30

const COMPACT_STAGE_WIDTH = 132;
const COMPACT_STAGE_HEIGHT = 99;
const COMPACT_STAGE_SCALE = COMPACT_STAGE_WIDTH / 800; // 0.165

function getStatusBadgeText(depth: number): string {
  if (depth >= 90) return '全层炸开';
  if (depth >= 35) return '半层透视';
  return '整机封装';
}

function getActiveLayerIndex(depth: number, layerCount: number): number {
  if (layerCount <= 1) return 0;
  if (depth >= 100) return layerCount - 1;
  return Math.min(layerCount - 1, Math.floor((depth / 100) * layerCount));
}

export default function IndexPage() {
  const taroRef = useRef<openCardTaro>();
  const mountedRef = useRef(true);
  const bootstrappedRef = useRef(false);
  const loadDataRef = useRef<OpenCardLoadData>();
  const demoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const storageLoadedRef = useRef(false);

  const [cardData, setCardData] = useState<CardData | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [selectedExhibitId, setSelectedExhibitId] = useState('mechanical-keyboard');
  const [mode, setMode] = useState<DisassemblyMode>('science');
  const [depth, setDepth] = useState(72);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [manualLayerIdx, setManualLayerIdx] = useState<number | null>(null);
  const [showEgg, setShowEgg] = useState(false);
  const [isCompact, setIsCompact] = useState(false);
  const [discoveredEggs, setDiscoveredEggs] = useState<string[]>([]);

  const clearDemoTimer = useCallback(() => {
    if (demoTimerRef.current) {
      clearTimeout(demoTimerRef.current);
      demoTimerRef.current = null;
    }
  }, []);

  const triggerOpeningExplosion = useCallback(
    (targetDepth: number) => {
      clearDemoTimer();
      setIsScrubbing(false);
      setDepth(0);
      demoTimerRef.current = setTimeout(() => {
        if (!mountedRef.current) return;
        setDepth(targetDepth > 0 ? targetDepth : 72);
        demoTimerRef.current = null;
      }, 220);
    },
    [clearDemoTimer],
  );

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      clearDemoTimer();
    };
  }, [clearDemoTimer]);

  const applyInitialPayload = useCallback(
    (data: CardData) => {
      const initial = data.views?.initial;
      if (initial?.defaultExhibitId) {
        setSelectedExhibitId(initial.defaultExhibitId);
      }
      const nextTargetDepth =
        typeof initial?.defaultDepth === 'number' && initial.defaultDepth > 0
          ? initial.defaultDepth
          : 72;
      if (data.userState?.preferredMode) {
        setMode(data.userState.preferredMode);
      }
      triggerOpeningExplosion(nextTargetDepth);
    },
    [triggerOpeningExplosion],
  );

  const measureWidgetSlot = useCallback(() => {
    const taro = taroRef.current;
    if (!taro || typeof taro.createSelectorQuery !== 'function') {
      return;
    }
    try {
      const query = taro.createSelectorQuery() as unknown as SelectorQueryChain;
      query.select('.widget-root').boundingClientRect();
      query.exec((res) => {
        if (!mountedRef.current || !Array.isArray(res)) {
          return;
        }
        const rect = res[0] as BoundingRectResult | null | undefined;
        const height = typeof rect?.height === 'number' ? rect.height : 0;
        if (height > 0) {
          setIsCompact(height < 360);
        }
      });
    } catch {
      // ignore measurement error and keep default responsive layout
    }
  }, []);

  const bootstrapCardData = useCallback(async () => {
    const taro = taroRef.current;
    if (!taro) {
      return;
    }
    setLoadFailed(false);
    const data = await resolveCardData(taro, loadDataRef.current);
    if (!mountedRef.current) {
      return;
    }
    if (data?.views?.initial?.exhibits?.length) {
      setCardData(data);
      applyInitialPayload(data);
      measureWidgetSlot();
    } else {
      setLoadFailed(true);
    }
  }, [applyInitialPayload, measureWidgetSlot]);

  const tryBootstrapCardData = useCallback(() => {
    if (bootstrappedRef.current || !taroRef.current) {
      return;
    }
    bootstrappedRef.current = true;
    void bootstrapCardData();
  }, [bootstrapCardData]);

  useLoad((...args: unknown[]) => {
    const query = args[0] as Record<string, unknown> | undefined;
    const data = args[1] as OpenCardLoadData | undefined;
    loadDataRef.current = extractOpenCardLoadData(query, data);
    tryBootstrapCardData();
  });

  useCardTaro((taro) => {
    taroRef.current = taro;
    tryBootstrapCardData();
    measureWidgetSlot();
  });

  useReady(() => {
    measureWidgetSlot();
  });

  const handleRetry = useCallback(async () => {
    const taro = taroRef.current;
    if (!taro) return;
    setLoadFailed(false);
    const fresh = await fetchCardData(taro);
    if (!mountedRef.current) return;
    if (fresh?.views?.initial?.exhibits?.length) {
      setCardData(fresh);
      applyInitialPayload(fresh);
      measureWidgetSlot();
    } else {
      setLoadFailed(true);
    }
  }, [applyInitialPayload, measureWidgetSlot]);

  const exhibits: BlueprintExhibit[] = cardData?.views?.initial?.exhibits ?? [];
  const activeExhibit: BlueprintExhibit | undefined =
    exhibits.find((item) => item.id === selectedExhibitId) ?? exhibits[0];

  useEffect(() => {
    if (!cardData || storageLoadedRef.current) return;
    const taro = taroRef.current;
    if (!taro) return;
    storageLoadedRef.current = true;
    try {
      const savedEggs = taro.getStorageSync('wanwu_eggs_v1');
      if (Array.isArray(savedEggs)) {
        const clean = savedEggs.filter((x): x is string => typeof x === 'string');
        if (clean.length > 0) {
          setDiscoveredEggs(clean);
        }
      }
    } catch {
      // ignore missing initial storage key
    }
  }, [cardData]);

  useEffect(() => {
    if (!cardData) return;
    const taro = taroRef.current;
    if (!taro) return;
    try {
      taro.setStorageSync('wanwu_card_ctx_v1', {
        exhibitId: selectedExhibitId,
        mode,
      });
    } catch {
      // ignore storage write unavailable in host preview
    }
  }, [cardData, mode, selectedExhibitId]);

  useEffect(() => {
    if (!activeExhibit || depth < 90) return;
    setDiscoveredEggs((prev) => {
      if (prev.includes(activeExhibit.id)) return prev;
      const next = [...prev, activeExhibit.id];
      const taro = taroRef.current;
      if (taro) {
        try {
          taro.setStorageSync('wanwu_eggs_v1', next);
        } catch {
          // ignore storage write unavailable in host preview
        }
      }
      return next;
    });
  }, [activeExhibit, depth]);

  const handleSelectExhibit = (id: string) => {
    setSelectedExhibitId(id);
    setManualLayerIdx(null);
    setShowEgg(false);
    triggerOpeningExplosion(72);
  };

  const handleToggleMode = (nextMode: DisassemblyMode) => {
    setMode(nextMode);
    setShowEgg(false);
  };

  const handleDepthChange = (nextVal: number, scrubbing: boolean) => {
    clearDemoTimer();
    const clamped = Math.max(0, Math.min(100, Math.round(nextVal)));
    setIsScrubbing(scrubbing);
    setDepth(clamped);
    setManualLayerIdx(null);
    if (clamped < 90 && showEgg) {
      setShowEgg(false);
    }
  };

  const handleQuickBurst = () => {
    clearDemoTimer();
    setIsScrubbing(false);
    setManualLayerIdx(null);
    if (depth >= 50) {
      setShowEgg(false);
      setDepth(0);
    } else {
      setDepth(100);
    }
  };

  const renderLoadingOrError = () => {
    if (loadFailed) {
      return (
        <View className="widget-adaptive">
          <Text className="widget-state-message">蓝图档案加载失败，请重试</Text>
          <View
            className="retry-button"
            ariaLabel="重新加载蓝图"
            onClick={() => {
              void handleRetry();
            }}
          >
            <Text className="retry-button-text">重新加载</Text>
          </View>
        </View>
      );
    }
    return (
      <View className="widget-adaptive">
        <Text className="widget-state-message">正在展开工业蓝图档案…</Text>
      </View>
    );
  };

  const renderExplodedLayers = (
    exhibit: BlueprintExhibit,
    activeIdx: number,
    stageScale: number,
    compactMode: boolean,
  ) => {
    const p = Math.max(0, Math.min(1, depth / 100));
    const isManualInspect = manualLayerIdx !== null;
    const axisOpacity = p > 0.04 ? Number((p * 0.72).toFixed(3)) : 0;
    const axisScaleY = (0.16 + 0.84 * p).toFixed(3);
    const ringScale = (0.78 + p * 0.24).toFixed(3);
    const ringOpacity = (0.72 - p * 0.34).toFixed(3);

    return exhibits.map((item) => {
      const cfg = EXPLODED_EXHIBITS[item.imageKey];
      const visible = item.id === exhibit.id;
      if (!cfg) return null;

      const stageW = compactMode ? COMPACT_STAGE_WIDTH : STANDARD_STAGE_WIDTH;
      const stageH = compactMode ? COMPACT_STAGE_HEIGHT : STANDARD_STAGE_HEIGHT;
      const axisLeftPx = Math.round(cfg.axisXRatio * stageW);
      const eggLeftPx = Math.max(
        10,
        Math.min(stageW - 60, Math.round(cfg.eggBeaconPos.x * stageScale - 26)),
      );
      const eggTopPx = Math.max(
        10,
        Math.min(stageH - 24, Math.round(cfg.eggBeaconPos.y * stageScale - 10)),
      );

      // Deduplicate pins per layerIndex so coffee's left/right ice blocks get one L2 pin
      const seenPinLayers = new Set<number>();

      return (
        <View
          key={item.id}
          className={
            visible ? 'stage-exhibit-slot' : 'stage-exhibit-slot is-hidden'
          }
          style={{
            width: `${stageW}px`,
            height: `${stageH}px`,
          }}
        >
          <View
            className="stage-floor-ring"
            style={{
              opacity: Number(ringOpacity),
              transform: `scale(${ringScale})`,
            }}
          />

          <View
            className={
              isScrubbing ? 'stage-axis-line is-scrubbing' : 'stage-axis-line'
            }
            style={{
              left: `${axisLeftPx}px`,
              opacity: axisOpacity,
              transform: `scaleY(${axisScaleY})`,
            }}
          />

          {cfg.parts.map((part) => {
            const st = computePartStyle(
              part,
              depth,
              stageScale,
              activeIdx,
              isManualInspect,
            );
            return (
              <Image
                key={part.id}
                src={part.url}
                mode="aspectFit"
                ariaLabel={`${item.name}结构层`}
                className={
                  isScrubbing ? 'exploded-part is-scrubbing' : 'exploded-part'
                }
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
                  clearDemoTimer();
                  setShowEgg(false);
                  const targetLayer =
                    part.coversLayers && part.coversLayers.includes(activeIdx)
                      ? activeIdx
                      : part.layerIndex;
                  setManualLayerIdx((prev) =>
                    prev === targetLayer ? null : targetLayer,
                  );
                }}
              />
            );
          })}

          {!compactMode
            ? cfg.parts.map((part) => {
                if (!part.calloutCode || seenPinLayers.has(part.layerIndex)) {
                  return null;
                }
                seenPinLayers.add(part.layerIndex);
                const st = computePartStyle(
                  part,
                  depth,
                  stageScale,
                  activeIdx,
                  isManualInspect,
                );
                const pinOpacity =
                  depth >= 24 ? Math.min(1, (depth - 24) / 28) : 0;
                const isSelectedPin =
                  !showEgg &&
                  (part.coversLayers
                    ? part.coversLayers.includes(activeIdx)
                    : activeIdx === part.layerIndex);
                const pinText =
                  isSelectedPin &&
                  part.coversLayers &&
                  activeIdx !== part.layerIndex
                    ? `L${activeIdx + 1}`
                    : part.calloutCode;
                return (
                  <View
                    key={`pin-${part.id}`}
                    className={
                      isSelectedPin
                        ? isScrubbing
                          ? 'stage-pin is-active is-scrubbing'
                          : 'stage-pin is-active'
                        : isScrubbing
                          ? 'stage-pin is-scrubbing'
                          : 'stage-pin'
                    }
                    style={{
                      transform: `translate(${st.pinLeftPx.toFixed(1)}px, ${st.pinTopPx.toFixed(1)}px)`,
                      opacity: Number(pinOpacity.toFixed(2)),
                    }}
                    ariaLabel={`聚焦${pinText}`}
                    onClick={() => {
                      clearDemoTimer();
                      setShowEgg(false);
                      const targetLayer =
                        part.coversLayers && part.coversLayers.includes(activeIdx)
                          ? activeIdx
                          : part.layerIndex;
                      setManualLayerIdx((prev) =>
                        prev === targetLayer ? null : targetLayer,
                      );
                    }}
                  >
                    <Text
                      className={
                        isSelectedPin
                          ? 'stage-pin-text is-active'
                          : 'stage-pin-text'
                      }
                    >
                      {pinText}
                    </Text>
                  </View>
                );
              })
            : null}

          {!compactMode && depth >= 90 ? (
            <View
              className={
                showEgg ? 'stage-egg-beacon is-active' : 'stage-egg-beacon'
              }
              style={{
                left: `${eggLeftPx}px`,
                top: `${eggTopPx}px`,
              }}
              ariaLabel="解锁隐藏彩蛋"
              onClick={() => setShowEgg((prev) => !prev)}
            >
              <Text className="stage-egg-beacon-text">★ 彩蛋</Text>
            </View>
          ) : null}
        </View>
      );
    });
  };

  const renderExhibitContent = (exhibit: BlueprintExhibit) => {
    const layers: BlueprintLayer[] =
      mode === 'absurd' ? exhibit.absurdLayers : exhibit.scienceLayers;
    const autoIdx = getActiveLayerIndex(depth, layers.length);
    const activeIdx =
      manualLayerIdx !== null && manualLayerIdx < layers.length
        ? manualLayerIdx
        : autoIdx;
    const activeLayer = layers[activeIdx] ?? layers[0];
    const isEggUnlocked = depth >= 90;
    const headerMetaText = `${exhibit.code} · ${exhibit.name}`;
    const eggProgressText = `★ ${discoveredEggs.length}/${exhibits.length}`;
    const depthValueText = isCompact
      ? `DEPTH ${depth}%`
      : `DEPTH ${depth}% · Z +${Math.round(depth * 0.42)}mm`;
    const statusText = getStatusBadgeText(depth);
    const layerTitleText =
      showEgg && isEggUnlocked
        ? exhibit.easterEggTitle
        : `${activeLayer.layerCode} · ${activeLayer.partName}`;
    const shortMaterial = activeLayer.materialSpec.split('·')[0].trim().slice(0, 8);
    const layerSpecText =
      showEgg && isEggUnlocked
        ? '90%+ 隐藏彩蛋'
        : `${shortMaterial} · ${activeLayer.weightRatio}`;
    const layerSubText =
      showEgg && isEggUnlocked
        ? exhibit.easterEggNote
        : activeLayer.engineerNote;
    const visibleTabs = layers;
    const readoutPanelClass =
      showEgg && isEggUnlocked
        ? 'readout-panel is-egg-mode'
        : mode === 'absurd'
          ? 'readout-panel is-absurd-mode'
          : 'readout-panel';

    return (
      <View className="museum-card-inner">
        <View className="top-meta-bar">
          <View className="meta-left">
            <Text className="meta-serial">{headerMetaText}</Text>
          </View>
          <View
            className={
              discoveredEggs.length > 0
                ? 'egg-counter-pill is-lit'
                : 'egg-counter-pill'
            }
          >
            <Text
              className={
                discoveredEggs.length > 0
                  ? 'egg-counter-text is-lit'
                  : 'egg-counter-text'
              }
            >
              {eggProgressText}
            </Text>
          </View>
          <View className="lens-toggle">
            <View
              className={mode === 'science' ? 'lens-pill is-active' : 'lens-pill'}
              ariaLabel="切换硬核科普视角"
              onClick={() => handleToggleMode('science')}
            >
              <Text
                className={
                  mode === 'science' ? 'lens-pill-text is-active' : 'lens-pill-text'
                }
              >
                科普
              </Text>
            </View>
            <View
              className={mode === 'absurd' ? 'lens-pill is-active-amber' : 'lens-pill'}
              ariaLabel="切换荒诞解构视角"
              onClick={() => handleToggleMode('absurd')}
            >
              <Text
                className={
                  mode === 'absurd'
                    ? 'lens-pill-text is-active-amber'
                    : 'lens-pill-text'
                }
              >
                荒诞
              </Text>
            </View>
          </View>
        </View>

        {isCompact ? (
          <View className="stage-compact-row">
            <View className="compact-image-box">
              {renderExplodedLayers(
                exhibit,
                activeIdx,
                COMPACT_STAGE_SCALE,
                true,
              )}
              <Text className="compact-depth-tag">{depthValueText}</Text>
            </View>
            <View className="compact-readout-col">
              <View className="layer-tab-row">
                {visibleTabs.map((layer, idx) => (
                  <View
                    key={layer.id}
                    className={
                      !showEgg && activeIdx === idx
                        ? 'layer-chip is-active'
                        : 'layer-chip'
                    }
                    ariaLabel={`查看${layer.layerCode}`}
                    onClick={() => {
                      setShowEgg(false);
                      setManualLayerIdx((prev) => (prev === idx ? null : idx));
                    }}
                  >
                    <Text
                      className={
                        !showEgg && activeIdx === idx
                          ? 'layer-chip-text is-active'
                          : 'layer-chip-text'
                      }
                    >
                      {layer.layerCode}
                    </Text>
                  </View>
                ))}
                {isEggUnlocked ? (
                  <View
                    className={
                      showEgg ? 'layer-chip is-egg-active' : 'layer-chip is-egg'
                    }
                    ariaLabel="查看隐藏彩蛋"
                    onClick={() => setShowEgg((prev) => !prev)}
                  >
                    <Text className="layer-chip-text is-egg">★</Text>
                  </View>
                ) : null}
              </View>
              <Text className="readout-title-compact">{layerTitleText}</Text>
              <Text className="readout-desc-compact">{layerSubText}</Text>
            </View>
          </View>
        ) : (
          <View className="stage-column">
            <View className="stage-viewport">
              <View
                className="stage-bg-hit"
                ariaLabel="恢复全景视角"
                onClick={() => {
                  if (manualLayerIdx !== null || showEgg) {
                    setManualLayerIdx(null);
                    setShowEgg(false);
                  }
                }}
              />
              <View className="reticle-corner reticle-tl" />
              <View className="reticle-corner reticle-tr" />
              <View className="reticle-corner reticle-bl" />
              <View className="reticle-corner reticle-br" />

              <View className="stage-hud-row">
                <View className="hud-badge">
                  <Text className="hud-badge-text">{depthValueText}</Text>
                </View>
                <View
                  className={
                    isEggUnlocked ? 'hud-status is-unlocked' : 'hud-status'
                  }
                  ariaLabel="快速切换整机或全炸"
                  onClick={handleQuickBurst}
                >
                  <Text
                    className={
                      isEggUnlocked
                        ? 'hud-status-text is-unlocked'
                        : 'hud-status-text'
                    }
                  >
                    {statusText}
                  </Text>
                </View>
              </View>

              <View className="stage-image-frame">
                {renderExplodedLayers(
                  exhibit,
                  activeIdx,
                  STANDARD_STAGE_SCALE,
                  false,
                )}
              </View>
            </View>

            <View className={readoutPanelClass}>
              <View className="readout-top-row">
                <View className="layer-tab-row">
                  {visibleTabs.map((layer, idx) => (
                    <View
                      key={layer.id}
                      className={
                        !showEgg && activeIdx === idx
                          ? 'layer-chip is-active'
                          : 'layer-chip'
                      }
                      ariaLabel={`查看${layer.layerCode}`}
                      onClick={() => {
                        setShowEgg(false);
                        setManualLayerIdx((prev) => (prev === idx ? null : idx));
                      }}
                    >
                      <Text
                        className={
                          !showEgg && activeIdx === idx
                            ? 'layer-chip-text is-active'
                            : 'layer-chip-text'
                        }
                      >
                        {layer.layerCode}
                      </Text>
                    </View>
                  ))}
                  {isEggUnlocked ? (
                    <View
                      className={
                        showEgg ? 'layer-chip is-egg-active' : 'layer-chip is-egg'
                      }
                      ariaLabel="查看隐藏彩蛋"
                      onClick={() => setShowEgg((prev) => !prev)}
                    >
                      <Text className="layer-chip-text is-egg">彩蛋</Text>
                    </View>
                  ) : null}
                </View>
                <Text className="part-count-tag">{layerSpecText}</Text>
              </View>
              <Text className="readout-title">{layerTitleText}</Text>
              <Text className="readout-desc">{layerSubText}</Text>
            </View>
          </View>
        )}

        <View className="control-dock">
          <View className="slider-row">
            <Text className="slider-label">拆解深度</Text>
            <View className="slider-wrap">
              <Slider
                min={0}
                max={100}
                step={2}
                value={depth}
                activeColor="#38E8FF"
                backgroundColor="rgba(56, 232, 255, 0.22)"
                blockColor="#FFB347"
                blockSize={16}
                onChanging={(event) => {
                  const v = Number(event.detail?.value ?? 0);
                  handleDepthChange(v, true);
                }}
                onChange={(event) => {
                  const v = Number(event.detail?.value ?? 0);
                  handleDepthChange(v, false);
                }}
              />
            </View>
            <Text className="slider-percent">{`${depth}%`}</Text>
            <View
              className={
                depth >= 50 ? 'burst-toggle-btn is-open' : 'burst-toggle-btn'
              }
              ariaLabel={depth >= 50 ? '收拢成整机' : '一键炸开'}
              onClick={handleQuickBurst}
            >
              <Text
                className={
                  depth >= 50
                    ? 'burst-toggle-text is-open'
                    : 'burst-toggle-text'
                }
              >
                {depth >= 50 ? '合拢' : '炸开'}
              </Text>
            </View>
          </View>

          <View className="exhibit-tabs">
            {exhibits.map((item) => {
              const selected = item.id === exhibit.id;
              return (
                <View
                  key={item.id}
                  className={selected ? 'exhibit-tab is-selected' : 'exhibit-tab'}
                  ariaLabel={`切换展品${item.shortLabel}`}
                  onClick={() => handleSelectExhibit(item.id)}
                >
                  <Text
                    className={
                      selected ? 'exhibit-tab-text is-selected' : 'exhibit-tab-text'
                    }
                  >
                    {item.shortLabel}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    );
  };

  return (
    <View className={isCompact ? 'widget-root is-compact' : 'widget-root'}>
      <View
        className="widget-body"
        __lynx_timing_flag="__lynx_timing_actual_fmp"
      >
        {activeExhibit ? renderExhibitContent(activeExhibit) : renderLoadingOrError()}
      </View>
    </View>
  );
}
