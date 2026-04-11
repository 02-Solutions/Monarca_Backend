/**
 * FileName: notifications.service.ts
 * Description: Service responsible for sending transactional emails and in-app
 *              notifications. Handles persistence of notification records, retry
 *              logic on failure, frequency control (anti-spam), per-company
 *              configuration, and Handlebars template compilation.
 *              Uses Resend as the email provider.
 * Authors: Original Monarca team
 * Last Modification made:
 * 10/04/2026 [Juan Pablo Narchi] Replaced Nodemailer with Resend as sole email provider.
 */

import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, FindOptionsWhere } from 'typeorm';
import { Resend } from 'resend';
import * as fs from 'fs';
import * as Handlebars from 'handlebars';
import { join } from 'path';

import { NotificationConfig } from './entities/notification-config.entity';
import { NotificationRecord } from './entities/notification-record.entity';
import { InAppNotification } from './entities/in-app-notification.entity';
import { NotificationFrequencyControl } from './entities/notification-frequency-control.entity';
import { EVENT_TYPES, NOTIFICATION_CHANNEL, NOTIFICATION_STATUS } from './constants/event-types.constants';

const TEMPLATE_MAP: Record<string, string> = {
  [EVENT_TYPES.REQUEST_CREATED]:  'request-created.html',
  [EVENT_TYPES.REQUEST_APPROVED]: 'request-approved.html',
  [EVENT_TYPES.REQUEST_UPDATED]:  'request-updated.html',
  [EVENT_TYPES.REQUEST_DENIED]:   'resquest-denied.html', // typo intencional — nombre de archivo existente
};

@Injectable()
export class NotificationsService {
  private resend: Resend;

  constructor(
    @InjectRepository(NotificationRecord)
    private readonly notifRepo: Repository<NotificationRecord>,
    @InjectRepository(NotificationConfig)
    private readonly configRepo: Repository<NotificationConfig>,
    @InjectRepository(InAppNotification)
    private readonly inAppRepo: Repository<InAppNotification>,
    @InjectRepository(NotificationFrequencyControl)
    private readonly freqRepo: Repository<NotificationFrequencyControl>,
  ) {
    if (process.env.RESEND_API_KEY) {
      this.resend = new Resend(process.env.RESEND_API_KEY);
    }
  }

  // ─── Privados ────────────────────────────────────────────────────────────────

  /**
   * compileTemplate - Compiles an HTML template with Handlebars using the given data.
   * Falls back to a plain HTML wrapper when no template exists for the event type.
   */
  private compileTemplate(eventType: string, data: Record<string, any>): string {
    const fileName = TEMPLATE_MAP[eventType];
    if (fileName) {
      // En desarrollo: src/notifications/templates/
      // En producción (dist): dist/src/notifications/templates/
      const templatePath = join(__dirname, '..', 'templates', fileName);
      try {
        const source = fs.readFileSync(templatePath, 'utf8');
        return Handlebars.compile(source)(data);
      } catch {
        // Si no puede leer el archivo (ej. path en dist difiere), usar fallback
      }
    }
    // Fallback genérico
    return `<p>${data.message ?? JSON.stringify(data)}</p>`;
  }

  /**
   * getOrCreateConfig - Returns the notification config for a given travel agency and
   * event type. If none exists, creates a default one with both channels enabled.
   */
  private async getOrCreateConfig(
    travelAgencyId: string,
    eventType: string,
  ): Promise<NotificationConfig> {
    let config = await this.configRepo.findOne({
      where: { id_travel_agency: travelAgencyId, event_type: eventType },
    });
    if (!config) {
      config = this.configRepo.create({
        id_travel_agency: travelAgencyId,
        event_type: eventType,
        email_enabled: true,
        in_app_enabled: true,
      });
      await this.configRepo.save(config);
    }
    return config;
  }

  /**
   * checkFrequency - Returns true if the notification can be sent (within limits).
   * Uses a sliding window of NOTIFICATION_WINDOW_MINUTES with a max of
   * NOTIFICATION_MAX_PER_WINDOW sends per user/event/channel combination.
   */
  private async checkFrequency(
    userId: string,
    eventType: string,
    channel: string,
  ): Promise<boolean> {
    const windowMinutes = parseInt(process.env.NOTIFICATION_WINDOW_MINUTES ?? '60', 10);
    const maxPerWindow = parseInt(process.env.NOTIFICATION_MAX_PER_WINDOW ?? '5', 10);
    const now = new Date();

    let record = await this.freqRepo.findOne({
      where: { id_user: userId, event_type: eventType, channel },
    });

    if (!record) {
      await this.freqRepo.save(
        this.freqRepo.create({ id_user: userId, event_type: eventType, channel }),
      );
      return true;
    }

    const windowMs = windowMinutes * 60 * 1000;
    const windowExpired = now.getTime() - record.window_start.getTime() > windowMs;

    if (windowExpired) {
      record.window_start = now;
      record.count_in_window = 1;
      record.last_sent_at = now;
      await this.freqRepo.save(record);
      return true;
    }

    if (record.count_in_window >= maxPerWindow) {
      return false;
    }

    record.count_in_window += 1;
    record.last_sent_at = now;
    await this.freqRepo.save(record);
    return true;
  }

  // ─── Email ───────────────────────────────────────────────────────────────────

  /**
   * sendMail - Sends a raw email via Resend (if RESEND_API_KEY is set) or Nodemailer
   * as fallback. Creates a NotificationRecord and updates its status to
   * sent/retrying/failed accordingly.
   */
  async sendMail(
    to: string,
    subject: string,
    text: string,
    html?: string,
    userId?: string,
    eventType?: string,
    requestId?: string,
  ) {
    const maxRetries = parseInt(process.env.NOTIFICATION_MAX_RETRIES ?? '3', 10);

    const record = await this.notifRepo.save(
      this.notifRepo.create({
        id_user: userId ?? '00000000-0000-0000-0000-000000000000',
        id_request: requestId ?? null,
        event_type: eventType ?? 'unknown',
        channel: NOTIFICATION_CHANNEL.EMAIL,
        subject,
        body: html ?? text,
        status: NOTIFICATION_STATUS.PENDING,
        max_retries: maxRetries,
      }),
    );

    if (!this.resend) {
      console.warn('RESEND_API_KEY no configurada — correo omitido en desarrollo');
      record.status = NOTIFICATION_STATUS.FAILED;
      record.error_message = 'RESEND_API_KEY not set';
      await this.notifRepo.save(record);
      return;
    }

    const fromAddress = `"Sistema Monarca" <${process.env.RESEND_FROM_EMAIL}>`;
    try {
      await this.resend.emails.send({ from: fromAddress, to, subject, text, html: html ?? text });
      console.log('Correo enviado correctamente vía Resend');
      record.status = NOTIFICATION_STATUS.SENT;
      record.sent_at = new Date();
    } catch (error) {
      if (record.retry_count < record.max_retries) {
        record.status = NOTIFICATION_STATUS.RETRYING;
        record.retry_count += 1;
      } else {
        record.status = NOTIFICATION_STATUS.FAILED;
      }
      record.error_message = error.message;
      console.error('Error enviando correo:', error.message);
      throw new InternalServerErrorException(`Failed to send email: ${error.message}`);
    }

    await this.notifRepo.save(record);
  }

  /**
   * sendNotification - Convenience wrapper around sendMail.
   */
  async sendNotification(
    to: string,
    subject: string,
    text: string,
    html?: string,
  ) {
    return this.sendMail(to, subject, text, html);
  }

  /**
   * notify - Main entry point for all notification dispatching.
   * Checks company config and frequency limits before sending.
   * Sends email if email_enabled; creates InAppNotification if in_app_enabled.
   *
   * Input: to               - recipient email
   *        subject          - email subject
   *        eventType        - one of EVENT_TYPES constants
   *        templateData     - data injected into the Handlebars template
   *        userId           - UUID of the recipient user
   *        requestId        - (optional) UUID of the related request
   *        travelAgencyId   - (optional) UUID of the travel agency for config lookup
   */
  async notify(
    to: string,
    subject: string,
    eventType: string,
    templateData: Record<string, any>,
    userId?: string,
    requestId?: string,
    travelAgencyId?: string,
  ) {
    const html = this.compileTemplate(eventType, templateData);
    const text = templateData.message ?? subject;

    if (travelAgencyId && userId) {
      const config = await this.getOrCreateConfig(travelAgencyId, eventType);

      if (config.email_enabled) {
        const canSend = await this.checkFrequency(userId, eventType, NOTIFICATION_CHANNEL.EMAIL);
        if (canSend) {
          await this.sendMail(to, subject, text, html, userId, eventType, requestId);
        }
      }

      if (config.in_app_enabled && userId) {
        const canSend = await this.checkFrequency(userId, eventType, NOTIFICATION_CHANNEL.IN_APP);
        if (canSend) {
          await this.createInAppNotification(
            userId,
            subject,
            templateData.message ?? text,
            eventType,
            requestId,
          );
        }
      }
    } else {
      // Sin config de empresa: enviar email directamente (compatibilidad hacia atrás)
      await this.sendMail(to, subject, text, html, userId, eventType, requestId);
    }
  }

  // ─── In-App ──────────────────────────────────────────────────────────────────

  /**
   * createInAppNotification - Creates a NotificationRecord of channel in_app
   * and its associated InAppNotification entry.
   */
  private async createInAppNotification(
    userId: string,
    title: string,
    message: string,
    eventType: string,
    requestId?: string,
  ) {
    const record = await this.notifRepo.save(
      this.notifRepo.create({
        id_user: userId,
        id_request: requestId ?? null,
        event_type: eventType,
        channel: NOTIFICATION_CHANNEL.IN_APP,
        subject: title,
        body: message,
        status: NOTIFICATION_STATUS.SENT,
        sent_at: new Date(),
      }),
    );

    await this.inAppRepo.save(
      this.inAppRepo.create({
        id_user: userId,
        id_notification: record.id,
        title,
        message,
      }),
    );
  }

  /**
   * getInAppNotifications - Returns all in-app notifications for a given user,
   * ordered from newest to oldest.
   */
  async getInAppNotifications(userId: string): Promise<InAppNotification[]> {
    return this.inAppRepo.find({
      where: { id_user: userId },
      order: { created_at: 'DESC' },
    });
  }

  /**
   * countUnread - Returns the number of unread in-app notifications for a user.
   */
  async countUnread(userId: string): Promise<number> {
    return this.inAppRepo.count({ where: { id_user: userId, is_read: false } });
  }

  /**
   * markAsRead - Marks a single in-app notification as read.
   * Only updates if the notification belongs to the given user.
   */
  async markAsRead(notifId: string, userId: string): Promise<InAppNotification | null> {
    const notif = await this.inAppRepo.findOne({
      where: { id: notifId, id_user: userId },
    });
    if (!notif) return null;
    notif.is_read = true;
    notif.read_at = new Date();
    return this.inAppRepo.save(notif);
  }

  /**
   * markAllAsRead - Marks all unread in-app notifications as read for a user.
   */
  async markAllAsRead(userId: string): Promise<void> {
    await this.inAppRepo
      .createQueryBuilder()
      .update(InAppNotification)
      .set({ is_read: true, read_at: new Date() })
      .where('id_user = :userId AND is_read = false', { userId })
      .execute();
  }

  // ─── Config por empresa ───────────────────────────────────────────────────────

  /**
   * getConfigByAgency - Returns all notification configs for a travel agency.
   * Auto-seeds defaults for all event types if none exist.
   */
  async getConfigByAgency(travelAgencyId: string): Promise<NotificationConfig[]> {
    const existing = await this.configRepo.find({ where: { id_travel_agency: travelAgencyId } });

    if (existing.length === 0) {
      const defaults = Object.values(EVENT_TYPES).map((eventType) =>
        this.configRepo.create({
          id_travel_agency: travelAgencyId,
          event_type: eventType,
          email_enabled: true,
          in_app_enabled: true,
        }),
      );
      return this.configRepo.save(defaults);
    }

    return existing;
  }

  /**
   * createConfig - Creates a new notification config entry for a travel agency.
   */
  async createConfig(data: Partial<NotificationConfig>): Promise<NotificationConfig> {
    return this.configRepo.save(this.configRepo.create(data));
  }

  /**
   * updateConfig - Updates email_enabled and/or in_app_enabled for a config entry.
   */
  async updateConfig(
    id: string,
    data: Partial<Pick<NotificationConfig, 'email_enabled' | 'in_app_enabled'>>,
  ): Promise<NotificationConfig | null> {
    await this.configRepo.update(id, data);
    return this.configRepo.findOne({ where: { id } });
  }

  // ─── Logs ────────────────────────────────────────────────────────────────────

  /**
   * getLogs - Returns notification records filtered by optional query params.
   * Supports filtering by userId, eventType, status, and date range.
   */
  async getLogs(query: {
    userId?: string;
    eventType?: string;
    status?: string;
    from?: string;
    to?: string;
  }): Promise<NotificationRecord[]> {
    const where: FindOptionsWhere<NotificationRecord> = {};

    if (query.userId)    where.id_user    = query.userId;
    if (query.eventType) where.event_type = query.eventType;
    if (query.status)    where.status     = query.status;
    if (query.from && query.to) {
      where.created_at = Between(new Date(query.from), new Date(query.to));
    }

    return this.notifRepo.find({ where, order: { created_at: 'DESC' } });
  }
}
