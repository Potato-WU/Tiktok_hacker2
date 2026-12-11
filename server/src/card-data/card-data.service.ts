import { Injectable } from '@nestjs/common';
import { getCuratedExhibits } from '../blueprint/museum-catalog';
import type { CardData } from './card-data.types';

@Injectable()
export class CardDataService {
  /**
   * 组装万物拆解博物馆完整 CardData payload，覆盖首屏和全层拆解视图。
   */
  buildCardData(_openId?: string, _delegateToken?: string): CardData {
    const exhibits = getCuratedExhibits();
    return {
      contractVersion: '1.0.0',
      displayMode: 'initial',
      views: {
        initial: {
          museumName: '万物拆解博物馆',
          defaultExhibitId: exhibits[0]?.id ?? 'mechanical-keyboard',
          defaultDepth: 65,
          exhibits,
        },
        inspect: {
          depthStops: [0, 50, 100],
          depthLabels: ['整机封装', '半层透视', '全层炸开'],
          easterEggThreshold: 90,
        },
      },
      userState: {
        lastExhibitId: exhibits[0]?.id ?? 'mechanical-keyboard',
        preferredMode: 'science',
      },
      meta: {
        source: 'blueprint-museum-catalog',
      },
    };
  }

  buildDyCardResponse(
    openId?: string,
    delegateToken?: string,
  ): { success: boolean; data: string } {
    try {
      const payload = this.buildCardData(openId, delegateToken);
      return {
        success: true,
        data: JSON.stringify(payload),
      };
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : '获取卡片数据失败';
      console.error('[CardData] build failed:', error);
      return {
        success: false,
        data: JSON.stringify({ error: message }),
      };
    }
  }
}
