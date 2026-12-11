import { Injectable } from '@nestjs/common';
import {
  AIPlatformLLMClient,
  type GenerateRequest,
} from '@open-dy/ai_coding_sdk/ai_platform_llm';
import type {
  BlueprintLayer,
  DisassemblyMode,
} from '../card-data/card-data.types';
import {
  callGenerateText,
  GenerateTextError,
} from './generate-text.helper';

const FALLBACK_MODEL_TENANT = 'all';
const FALLBACK_MODEL_KEY = 'doubao-seed-2.0-lite-260215';

const RESTRICTED_TOPIC_PATTERN =
  /(股票|基金|理财|贷款|借贷|信用卡|外汇|虚拟币|比特币|诊疗|处方|用药|开药|整容|医美|彩票|赌博|赌场|武器|枪械|导弹|核弹|政治人物|时政|诉讼|官司|募捐|慈善|手机号卡|宽带办理|算命|占卜|八字|风水|符咒|相亲|婚恋|交友|捕鱼|德州扑克|麻将赌|高考押题|学科培训|殡葬|白事)/;

export interface CustomBlueprintResult {
  id: string;
  code: string;
  name: string;
  subtitle: string;
  archetype?: string;
  imageUrl?: string;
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

type RequestContext = {
  delegateToken?: string;
  logid?: string;
};

type RawLayerPayload = {
  layerCode?: unknown;
  partName?: unknown;
  shortLabel?: unknown;
  materialSpec?: unknown;
  weightRatio?: unknown;
  functionDesc?: unknown;
  engineerNote?: unknown;
  accent?: unknown;
  geometryType?: unknown;
};

type RawBlueprintPayload = {
  code?: unknown;
  name?: unknown;
  subtitle?: unknown;
  archetype?: unknown;
  partCount?: unknown;
  complexity?: unknown;
  metrics?: {
    precision?: unknown;
    absurdity?: unknown;
    repairability?: unknown;
  };
  summary?: unknown;
  layers?: unknown;
  easterEggTitle?: unknown;
  easterEggNote?: unknown;
};

export class BlueprintValidationError extends Error {
  constructor(
    readonly errorCode: string,
    message: string,
  ) {
    super(message);
    this.name = 'BlueprintValidationError';
  }
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function asNonEmptyString(value: unknown, fallback?: string): string {
  if (typeof value === 'string' && value.trim()) {
    return value.trim();
  }
  if (fallback !== undefined) {
    return fallback;
  }
  throw new BlueprintValidationError(
    'INVALID_AI_BLUEPRINT',
    'AI 返回的蓝图字段缺失，请重试拆解',
  );
}

function normalizeAccent(value: unknown, idx: number): 'cyan' | 'amber' | 'ice' {
  if (value === 'cyan' || value === 'amber' || value === 'ice') {
    return value;
  }
  const palette: Array<'cyan' | 'amber' | 'ice'> = [
    'ice',
    'cyan',
    'amber',
    'cyan',
    'ice',
  ];
  return palette[idx % palette.length];
}

const GEOMETRY_TYPES: Array<'shell' | 'matrix' | 'ring' | 'core' | 'chassis'> = [
  'shell',
  'matrix',
  'ring',
  'core',
  'chassis',
];

function normalizeGeometryType(
  value: unknown,
  idx: number,
): 'shell' | 'matrix' | 'ring' | 'core' | 'chassis' {
  if (
    value === 'shell' ||
    value === 'matrix' ||
    value === 'ring' ||
    value === 'core' ||
    value === 'chassis'
  ) {
    return value;
  }
  return GEOMETRY_TYPES[idx % GEOMETRY_TYPES.length];
}

function clampMetric(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(10, Math.min(99, Math.round(value)));
  }
  return fallback;
}

function parseGeneratedBlueprint(
  rawText: string,
  objectName: string,
  mode: DisassemblyMode,
): CustomBlueprintResult {
  const cleaned = stripJsonFences(rawText);
  let parsed: RawBlueprintPayload;
  try {
    parsed = JSON.parse(cleaned) as RawBlueprintPayload;
  } catch {
    throw new BlueprintValidationError(
      'INVALID_AI_JSON',
      'AI 蓝图结构解析失败，请再试一次',
    );
  }

  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.layers)) {
    throw new BlueprintValidationError(
      'INVALID_AI_BLUEPRINT',
      'AI 未返回完整的五层结构，请重试',
    );
  }

  if (parsed.layers.length < 3) {
    throw new BlueprintValidationError(
      'INVALID_AI_BLUEPRINT',
      'AI 返回的结构层数不足，请重试',
    );
  }

  const layers: BlueprintLayer[] = parsed.layers
    .slice(0, 5)
    .map((item, idx) => {
      const layer = (item ?? {}) as RawLayerPayload;
      const partName = asNonEmptyString(layer.partName);
      const rawShort =
        typeof layer.shortLabel === 'string' && layer.shortLabel.trim()
          ? layer.shortLabel.trim().slice(0, 7)
          : partName.slice(0, 6);
      return {
        id: `ai-l-${Date.now()}-${idx + 1}`,
        layerCode: asNonEmptyString(layer.layerCode, `L${idx + 1}`),
        partName,
        shortLabel: rawShort,
        materialSpec: asNonEmptyString(layer.materialSpec, '复合工程材质'),
        weightRatio: asNonEmptyString(layer.weightRatio, '20%'),
        functionDesc: asNonEmptyString(layer.functionDesc),
        engineerNote: asNonEmptyString(layer.engineerNote),
        accent: normalizeAccent(layer.accent, idx),
        geometryType: normalizeGeometryType(layer.geometryType, idx),
      };
    });

  const rawPartCount =
    typeof parsed.partCount === 'number' && Number.isFinite(parsed.partCount)
      ? Math.max(12, Math.min(999, Math.round(parsed.partCount)))
      : 84;

  const serialSuffix = String(Date.now()).slice(-3);
  const rawMetrics =
    parsed.metrics && typeof parsed.metrics === 'object' ? parsed.metrics : {};

  return {
    id: `ai-${Date.now()}`,
    code: asNonEmptyString(parsed.code, `AI-${serialSuffix}`),
    name: asNonEmptyString(parsed.name, objectName),
    subtitle: asNonEmptyString(
      parsed.subtitle,
      mode === 'absurd' ? '赛博荒诞结构解构蓝图' : '精密工业科普拆解蓝图',
    ),
    archetype: asNonEmptyString(
      parsed.archetype,
      mode === 'absurd' ? '脑洞赛博构型' : '复合工程构型',
    ),
    mode,
    partCount: rawPartCount,
    complexity: asNonEmptyString(parsed.complexity, '★★★★☆'),
    metrics: {
      precision: clampMetric(rawMetrics.precision, mode === 'science' ? 88 : 64),
      absurdity: clampMetric(rawMetrics.absurdity, mode === 'absurd' ? 92 : 28),
      repairability: clampMetric(rawMetrics.repairability, 72),
    },
    summary: asNonEmptyString(parsed.summary),
    layers,
    easterEggTitle: asNonEmptyString(
      parsed.easterEggTitle,
      '隐藏零件 · 设计师的秘密微调旋钮',
    ),
    easterEggNote: asNonEmptyString(parsed.easterEggNote),
    generatedAt: new Date().toISOString(),
  };
}

const MAX_BLUEPRINT_CACHE_SIZE = 40;

@Injectable()
export class BlueprintAiService {
  private readonly blueprintCache = new Map<string, CustomBlueprintResult>();

  async disassembleObject(
    rawObjectName: string,
    mode: DisassemblyMode,
    context: RequestContext,
  ): Promise<CustomBlueprintResult> {
    const objectName = rawObjectName.trim();
    if (!objectName || objectName.length > 30) {
      throw new BlueprintValidationError(
        'INVALID_OBJECT_NAME',
        '请输入 1 到 30 个字的物件或脑洞名称',
      );
    }

    if (RESTRICTED_TOPIC_PATTERN.test(objectName)) {
      throw new BlueprintValidationError(
        'RESTRICTED_TOPIC',
        '该主题涉及受限领域，暂不支持在蓝图博物馆中拆解，请换一个日常物件或趣味脑洞。',
      );
    }

    const cacheKey = `${objectName.toLowerCase()}::${mode}`;
    const cached = this.blueprintCache.get(cacheKey);
    if (cached) {
      this.blueprintCache.delete(cacheKey);
      this.blueprintCache.set(cacheKey, cached);
      return cached;
    }

    const client = new AIPlatformLLMClient({
      accessToken: context.delegateToken,
      streamTimeoutMs: 120_000,
      defaultHeaders: context.logid
        ? { 'x-tt-logid': context.logid }
        : undefined,
    });

    const lensPrompt =
      mode === 'absurd'
        ? '采用【荒诞解构模式】：把该对象严肃当成精密航天/赛博硬件来拆解，一本正经地胡说八道，用冷幽默和年轻人口吻写出令人拍案叫绝的脑洞零件名、奇葩材质参数和工程师吐槽批注。'
        : '采用【硬核科普模式】：像工业设计博物馆的资深结构工程师一样，真实、专业、通俗地拆解该对象的核心结构分层、真实材质工艺、比重与物理学/运行原理，并在批注里给出一句精辟有趣的冷知识。';

    const systemPrompt = [
      '你是「万物拆解博物馆」的首席蓝图结构师。',
      lensPrompt,
      '请严格输出一个合法 JSON 对象（不要 Markdown 代码块、不要任何前后解释），包含字段：',
      '{',
      '  "code": "AI-3位编号，例如 AI-404",',
      '  "name": "展品正式名称（简短有力）",',
      '  "subtitle": "副标题（12字以内）",',
      '  "archetype": "4-8字工程归类标签，例如 碳基恒温生物机",',
      '  "partCount": 整数(30-400),',
      '  "complexity": "★★★★☆",',
      '  "metrics": { "precision": 60-99整数, "absurdity": 15-99整数, "repairability": 15-99整数 },',
      '  "summary": "一句总结该物件核心构造逻辑（35-55字）",',
      '  "layers": [',
      '    {',
      '      "layerCode": "L1 到 L5",',
      '      "partName": "零件或结构层名称（6-14字）",',
      '      "shortLabel": "3-6字精简图注名，用于3D蓝图标签",',
      '      "materialSpec": "材质与关键参数（8-18字）",',
      '      "weightRatio": "占比百分比，如 24%（5层之和约100%）",',
      '      "functionDesc": "核心作用与工作机制（22-40字）",',
      '      "engineerNote": "工程师冷幽默或硬核冷知识批注（16-32字）",',
      '      "accent": "cyan 或 amber 或 ice",',
      '      "geometryType": "shell | matrix | ring | core | chassis（5层建议各异）"',
      '    }',
      '  ],',
      '  "easterEggTitle": "隐藏零件 · 简短标题",',
      '  "easterEggNote": "90%深度才能解锁的彩蛋观察（25-45字）"',
      '}',
      '注意：layers 必须严格返回 5 层（从外层 L1 到核心底座 L5），不得包含任何违规、敏感、广告或导流信息。',
    ].join('\n');

    const req: GenerateRequest = {
      ModelTenant: FALLBACK_MODEL_TENANT,
      ModelKey: FALLBACK_MODEL_KEY,
      Source: 5,
      Messages: [
        { Role: 'system', Content: systemPrompt },
        {
          Role: 'user',
          Content: `请拆解对象：「${objectName}」。只返回 JSON 对象。`,
        },
      ],
      Params: {
        Temperature: mode === 'absurd' ? 0.8 : 0.4,
        MaxTokens: 1350,
        ThinkingType: 'disabled',
      },
    };

    try {
      const result = await callGenerateText(() => client.generate(req));
      const blueprint = parseGeneratedBlueprint(result.text, objectName, mode);
      if (this.blueprintCache.size >= MAX_BLUEPRINT_CACHE_SIZE) {
        const oldestKey = this.blueprintCache.keys().next().value;
        if (oldestKey !== undefined) {
          this.blueprintCache.delete(oldestKey);
        }
      }
      this.blueprintCache.set(cacheKey, blueprint);
      return blueprint;
    } catch (error) {
      if (
        error instanceof BlueprintValidationError ||
        error instanceof GenerateTextError
      ) {
        throw error;
      }
      throw new BlueprintValidationError(
        'AI_DISASSEMBLE_FAILED',
        'AI 蓝图生成暂时繁忙，请稍后再试',
      );
    }
  }
}
