import { Module } from '@nestjs/common';
import { BlueprintAiService } from './ai-platform.service';
import { BlueprintController } from './blueprint.controller';

@Module({
  controllers: [BlueprintController],
  providers: [BlueprintAiService],
  exports: [BlueprintAiService],
})
export class BlueprintModule {}
