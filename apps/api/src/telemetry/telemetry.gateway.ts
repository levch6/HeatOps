import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';

export interface TelemetryUpdatePayload {
  nodeId: string;
  temperature: number;
  pressure: number;
  load: number;
  timestamp: string;
}

export interface NodeStatusPayload {
  nodeId: string;
  status: string;
  previousStatus: string;
}

export interface AlertNewPayload {
  id: string;
  nodeId: string;
  severity: string;
  message: string;
}

@WebSocketGateway({ cors: { origin: 'http://localhost:3000' } })
export class TelemetryGateway {
  @WebSocketServer()
  server!: Server;

  emitTelemetryUpdate(payload: TelemetryUpdatePayload) {
    this.server.emit('telemetry:update', payload);
  }

  emitNodeStatus(payload: NodeStatusPayload) {
    this.server.emit('node:status', payload);
  }

  emitAlertNew(payload: AlertNewPayload) {
    this.server.emit('alert:new', payload);
  }

  emitSimulatorAccident(boilerId: string, affectedNodes: string[]) {
    this.server.emit('simulator:accident', { boilerId, affectedNodes });
  }

  emitSimulatorReset() {
    this.server.emit('simulator:reset', {});
  }
}
