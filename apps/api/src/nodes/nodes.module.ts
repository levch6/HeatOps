import { Module } from '@nestjs/common';
import { NodesController } from './nodes.controller';
import { NodesService } from './nodes.service';
import { ConnectionsController } from './connections.controller';

@Module({
  controllers: [NodesController, ConnectionsController],
  providers: [NodesService],
  exports: [NodesService],
})
export class NodesModule {}
