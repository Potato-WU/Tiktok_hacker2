/**
 * CardData 类型定义（SSOT）。
 * 同步维护 server/src/card-data/card-data.types.ts 与 buildCardData() 返回值。
 */

export type DisassemblyMode = 'science' | 'absurd';

export type ExhibitImageKey = 'keyboard' | 'walkman' | 'helmet' | 'coffee';

export interface BlueprintLayer {
  id: string;
  layerCode: string;
  partName: string;
  shortLabel?: string;
  materialSpec: string;
  weightRatio: string;
  functionDesc: string;
  engineerNote: string;
  accent: 'cyan' | 'amber' | 'ice';
  geometryType?: 'shell' | 'matrix' | 'ring' | 'core' | 'chassis';
}

export interface BlueprintExhibit {
  id: string;
  code: string;
  shortLabel: string;
  name: string;
  subtitle: string;
  imageKey: ExhibitImageKey;
  imageUrl: string;
  partCount: number;
  complexity: string;
  scienceSummary: string;
  absurdSummary: string;
  scienceLayers: BlueprintLayer[];
  absurdLayers: BlueprintLayer[];
  easterEggTitle: string;
  easterEggNote: string;
}

export interface MuseumInitialView {
  museumName: string;
  defaultExhibitId: string;
  defaultDepth: number;
  exhibits: BlueprintExhibit[];
}

export interface MuseumInspectView {
  depthStops: number[];
  depthLabels: string[];
  easterEggThreshold: number;
}

export interface CardDataViews {
  initial: MuseumInitialView;
  inspect: MuseumInspectView;
}

export interface CardData {
  contractVersion: string;
  displayMode: keyof CardDataViews;
  views: CardDataViews;
  userState?: {
    lastExhibitId?: string;
    preferredMode?: DisassemblyMode;
  };
  meta?: {
    source?: string;
  };
}

/** 平台 dy_card/data 外层响应壳（固定） */
export interface DyCardApiResponse {
  success: boolean;
  data: string;
  message?: string;
}
