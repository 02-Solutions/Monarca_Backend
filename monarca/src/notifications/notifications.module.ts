/**
 * FileName: notifications.module
 * Description: NestJS module that registers NotificationsController and NotificationsService.
 *              Exports NotificationsService so other modules can inject it to send emails.
 * Authors: Original Moncarca team
 * Last Modification made:
 * 25/02/2026 [Diego de la Vega] Added detailed comments and documentation for clarity and maintainability.
 * 09/04/2026 [Juan Pablo Narchi] Registered 4 new notification entities via TypeOrmModule.forFeature
 *            (NotificationConfig, NotificationRecord, InAppNotification, NotificationFrequencyControl).
 */

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { NotificationConfig } from './entities/notification-config.entity';
import { NotificationRecord } from './entities/notification-record.entity';
import { InAppNotification } from './entities/in-app-notification.entity';
import { NotificationFrequencyControl } from './entities/notification-frequency-control.entity';
import { GuardsModule } from 'src/guards/guards.module';

@Module({
  imports: [
    GuardsModule,
    TypeOrmModule.forFeature([
      NotificationConfig,
      NotificationRecord,
      InAppNotification,
      NotificationFrequencyControl,
    ]),
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
