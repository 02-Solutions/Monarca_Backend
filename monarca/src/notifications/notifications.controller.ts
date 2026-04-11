/**
 * FileName: notifications.controller.ts
 * Description: REST controller for the Notifications module. Exposes endpoints for
 *              in-app notification management (ST-4), per-company notification
 *              configuration (ST-5), and notification log queries (ST-7).
 * Authors: Original Monarca team
 * Last Modification made:
 * 09/04/2026 [Juan Pablo Narchi] Implemented all endpoints for ST-4, ST-5, and ST-7.
 */

import {
  Controller,
  Get,
  Patch,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { AuthGuard } from 'src/guards/auth.guard';
import { PermissionsGuard } from 'src/guards/permissions.guard';
import { RequestInterface } from 'src/guards/interfaces/request.interface';
import { CreateNotificationConfigDto } from './dto/create-notification-config.dto';
import { UpdateNotificationConfigDto } from './dto/update-notification-config.dto';
import { QueryNotificationLogsDto } from './dto/query-notification-logs.dto';

@UseGuards(AuthGuard, PermissionsGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  // ─── In-App (ST-4) ───────────────────────────────────────────────────────────

  /**
   * GET /notifications/in-app/unread/count
   * Returns the number of unread in-app notifications for the authenticated user.
   * Must be declared before /:id/read to avoid route collision.
   */
  @Get('in-app/unread/count')
  async countUnread(@Req() req: RequestInterface) {
    const userId = req.sessionInfo.id;
    const count = await this.notificationsService.countUnread(userId);
    return { count };
  }

  /**
   * GET /notifications/in-app
   * Returns all in-app notifications for the authenticated user, newest first.
   */
  @Get('in-app')
  async getInApp(@Req() req: RequestInterface) {
    return this.notificationsService.getInAppNotifications(req.sessionInfo.id);
  }

  /**
   * PATCH /notifications/in-app/:id/read
   * Marks a single in-app notification as read.
   */
  @Patch('in-app/:id/read')
  async markAsRead(@Param('id') id: string, @Req() req: RequestInterface) {
    return this.notificationsService.markAsRead(id, req.sessionInfo.id);
  }

  /**
   * PATCH /notifications/in-app/read-all
   * Marks all unread in-app notifications as read for the authenticated user.
   */
  @Patch('in-app/read-all')
  async markAllAsRead(@Req() req: RequestInterface) {
    await this.notificationsService.markAllAsRead(req.sessionInfo.id);
    return { message: 'All notifications marked as read.' };
  }

  // ─── Config por empresa (ST-5) ────────────────────────────────────────────────

  /**
   * GET /notifications/config/:travelAgencyId
   * Returns all notification configs for a travel agency.
   * Auto-seeds defaults if none exist.
   */
  @Get('config/:travelAgencyId')
  async getConfig(@Param('travelAgencyId') travelAgencyId: string) {
    return this.notificationsService.getConfigByAgency(travelAgencyId);
  }

  /**
   * POST /notifications/config
   * Creates a new notification config entry for a travel agency.
   */
  @Post('config')
  async createConfig(@Body() dto: CreateNotificationConfigDto) {
    return this.notificationsService.createConfig(dto);
  }

  /**
   * PATCH /notifications/config/:id
   * Updates email_enabled and/or in_app_enabled for a config entry.
   */
  @Patch('config/:id')
  async updateConfig(
    @Param('id') id: string,
    @Body() dto: UpdateNotificationConfigDto,
  ) {
    return this.notificationsService.updateConfig(id, dto);
  }

  // ─── Logs (ST-7) ─────────────────────────────────────────────────────────────

  /**
   * GET /notifications/logs
   * Returns notification records filtered by optional query params:
   * userId, eventType, status, from (date), to (date).
   */
  @Get('logs')
  async getLogs(@Query() query: QueryNotificationLogsDto) {
    return this.notificationsService.getLogs(query);
  }
}
