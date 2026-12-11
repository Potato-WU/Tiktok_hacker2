/**
 * 与 opencard/card-data/types.ts 保持同步（server 独立部署时随 CardDataModule 一起发布）。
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

export interface DyCardApiResponse {
  success: boolean;
  data: string;
  message?: string;
}
