import { Controller, UseGuards, Get, Post, Param, Body } from '@nestjs/common';
import { ApiTags, ApiSecurity, ApiOperation, ApiResponse, ApiParam, ApiBody } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';import { SessionService } from './session.service';
import { IsString, IsObject } from 'class-validator';

class CreateEventDto {
  @IsString()
  kind: string;

  @IsObject()
  data: any;
}

@ApiTags('ap2')
@ApiSecurity('api-key')
@UseGuards(AuthGuard('api-key'))@Controller('api/ap2')
export class AP2Controller {
  constructor(private readonly sessionService: SessionService) {}

  @Get('sessions/:sessionId')
  @ApiOperation({
    summary: 'Get AP2 session snapshot',
    description: 'Returns complete session state including mandates and status timeline'
  })
  @ApiParam({ name: 'sessionId', description: 'Session ID' })
  @ApiResponse({
    status: 200,
    description: 'Session snapshot',
    schema: {
      type: 'object',
      properties: {
        sessionId: { type: 'string' },
        merchantId: { type: 'string' },
        mandates: {
          type: 'object',
          properties: {
            intent: { type: 'object', nullable: true },
            cart: { type: 'object', nullable: true },
            payment: { type: 'object', nullable: true }
          }
        },
        status: { type: 'string' },
        timeline: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              status: { type: 'string' },
              timestamp: { type: 'string' },
              data: { type: 'object' }
            }
          }
        },
        order: {
          type: 'object',
          nullable: true,
          properties: {
            id: { type: 'string' },
            status: { type: 'string' },
            txHash: { type: 'string', nullable: true },
            settledAt: { type: 'string', nullable: true }
          }
        },
        createdAt: { type: 'string' },
        updatedAt: { type: 'string' }
      }
    }
  })
  @ApiResponse({ status: 404, description: 'Session not found' })
  async getSessionSnapshot(@Param('sessionId') sessionId: string) {
    return this.sessionService.getSessionSnapshot(sessionId);
  }

  @Post('sessions/:sessionId/events')
  @ApiOperation({
    summary: 'Add event to session',
    description: 'Appends an audit/challenge event to the session'
  })
  @ApiParam({ name: 'sessionId', description: 'Session ID' })
  @ApiBody({ type: CreateEventDto })
  @ApiResponse({
    status: 201,
    description: 'Event created',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        sessionId: { type: 'string' },
        kind: { type: 'string' },
        dataJSON: { type: 'object' },
        at: { type: 'string' }
      }
    }
  })
  async addSessionEvent(
    @Param('sessionId') sessionId: string,
    @Body() dto: CreateEventDto,
  ) {
    const event = await this.sessionService.addEvent(sessionId, dto.kind, dto.data);

    return {
      id: event.id,
      sessionId: event.sessionId,
      kind: event.kind,
      dataJSON: event.dataJSON,
      at: event.at.toISOString(),
    };
  }
}