import { Body, Controller, Get, Headers, HttpCode, Post } from '@nestjs/common';
import type { DisassemblyMode } from '../card-data/card-data.types';
import {
  BlueprintAiService,
  BlueprintValidationError,
} from './ai-platform.service';
import { GenerateTextError } from './generate-text.helper';
import { getCuratedExhibits } from './museum-catalog';

interface DisassembleBody {
  objectName?: string;
  mode?: DisassemblyMode;
}

@Controller('api/blueprint')
export class BlueprintController {
  constructor(private readonly blueprintAiService: BlueprintAiService) {}

  @Get('catalog')
  @HttpCode(200)
  getCatalog() {
    return {
      success: true,
      data: {
        exhibits: getCuratedExhibits(),
      },
    };
  }

  @Post('disassemble')
  @HttpCode(200)
  async disassemble(
    @Body() body: DisassembleBody,
    @Headers('x-dy-delegatetoken') delegateToken?: string,
    @Headers('x-tt-logid') logid?: string,
  ) {
    const objectName =
      typeof body?.objectName === 'string' ? body.objectName : '';
    const mode: DisassemblyMode =
      body?.mode === 'absurd' ? 'absurd' : 'science';

    try {
      const blueprint = await this.blueprintAiService.disassembleObject(
        objectName,
        mode,
        { delegateToken, logid },
      );
      return {
        success: true,
        data: blueprint,
      };
    } catch (error) {
      if (error instanceof BlueprintValidationError) {
        return {
          success: false,
          errorCode: error.errorCode,
          message: error.message,
        };
      }
      if (error instanceof GenerateTextError) {
        console.error('[Blueprint] AI generate failed:', {
          kind: error.kind,
          errNo: error.details.errNo,
          logId: error.details.logId,
        });
        const userMessage =
          error.kind === 'auth_error'
            ? '当前应用暂无 AI 模型调用权限，请稍后再试'
            : error.kind === 'timeout'
              ? 'AI 蓝图推导超时，请换个简短关键词再试'
              : 'AI 蓝图生成失败，请稍后重试';
        return {
          success: false,
          errorCode: `LLM_${error.kind.toUpperCase()}`,
          message: userMessage,
        };
      }
      return {
        success: false,
        errorCode: 'BLUEPRINT_INTERNAL_ERROR',
        message: '服务器处理异常，请稍后重试',
      };
    }
  }
}
