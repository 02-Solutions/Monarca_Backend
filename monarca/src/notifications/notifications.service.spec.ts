/**
 * FileName: notifications.service.spec.ts
 * Description: Unit tests for NotificationsService. Covers sendMail status transitions
 *              (pending→sent, pending→retrying, retrying→failed), frequency control
 *              window logic, and in-app notification creation.
 * Authors: Juan Pablo Narchi
 * Last Modification made:
 * 09/04/2026 [Juan Pablo Narchi] Full rewrite to cover ST-2, ST-3, ST-6 logic.
 */

import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotificationsService } from './notifications.service';
import { NotificationRecord } from './entities/notification-record.entity';
import { NotificationConfig } from './entities/notification-config.entity';
import { InAppNotification } from './entities/in-app-notification.entity';
import { NotificationFrequencyControl } from './entities/notification-frequency-control.entity';

const makeRepo = () => ({
  findOne: jest.fn(),
  find: jest.fn(),
  count: jest.fn(),
  save: jest.fn(),
  create: jest.fn((data) => ({ ...data })),
  update: jest.fn(),
  createQueryBuilder: jest.fn(() => ({
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    execute: jest.fn(),
  })),
});

describe('NotificationsService', () => {
  let service: NotificationsService;
  let notifRepo: ReturnType<typeof makeRepo>;
  let configRepo: ReturnType<typeof makeRepo>;
  let inAppRepo: ReturnType<typeof makeRepo>;
  let freqRepo: ReturnType<typeof makeRepo>;

  /**
   * beforeEach - Sets up the testing module with mocked repositories before each test.
   * Input: None
   * Output: Initializes service and repository mocks.
   */
  beforeEach(async () => {
    notifRepo = makeRepo();
    configRepo = makeRepo();
    inAppRepo  = makeRepo();
    freqRepo   = makeRepo();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: getRepositoryToken(NotificationRecord),          useValue: notifRepo },
        { provide: getRepositoryToken(NotificationConfig),          useValue: configRepo },
        { provide: getRepositoryToken(InAppNotification),           useValue: inAppRepo },
        { provide: getRepositoryToken(NotificationFrequencyControl), useValue: freqRepo },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);

    // Silenciar logs en tests
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => jest.clearAllMocks());

  /**
   * should be defined - Verifies that NotificationsService is correctly instantiated.
   * Input: None
   * Output: Passes if the service instance is defined.
   */
  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── sendMail ──────────────────────────────────────────────────────────────

  describe('sendMail', () => {
    /**
     * marks record as sent on successful delivery.
     * Input: mocked transporter that resolves
     * Output: notifRepo.save called with status 'sent' and sent_at set
     */
    it('marks record as sent on successful delivery', async () => {
      const record = { id: '1', retry_count: 0, max_retries: 3, status: 'pending' };
      notifRepo.save.mockResolvedValueOnce(record).mockResolvedValueOnce({ ...record, status: 'sent' });
      notifRepo.create.mockReturnValue(record);

      (service as any).transporter = { sendMail: jest.fn().mockResolvedValue({}) };

      await service.sendMail('to@test.com', 'Subject', 'text', undefined, 'user-1', 'request_created');

      const secondSaveCall = notifRepo.save.mock.calls[1][0];
      expect(secondSaveCall.status).toBe('sent');
      expect(secondSaveCall.sent_at).toBeInstanceOf(Date);
    });

    /**
     * marks record as retrying on first failure (retry_count < max_retries).
     * Input: mocked transporter that rejects
     * Output: notifRepo.save called with status 'retrying' and incremented retry_count
     */
    it('marks record as retrying on first failure', async () => {
      const record = { id: '1', retry_count: 0, max_retries: 3, status: 'pending' };
      notifRepo.save.mockResolvedValue(record);
      notifRepo.create.mockReturnValue(record);

      (service as any).transporter = { sendMail: jest.fn().mockRejectedValue(new Error('SMTP error')) };

      await service.sendMail('to@test.com', 'Subject', 'text', undefined, 'user-1', 'request_created');

      const secondSaveCall = notifRepo.save.mock.calls[1][0];
      expect(secondSaveCall.status).toBe('retrying');
      expect(secondSaveCall.retry_count).toBe(1);
    });

    /**
     * marks record as failed when retry_count reaches max_retries.
     * Input: mocked transporter that rejects, record with retry_count === max_retries
     * Output: notifRepo.save called with status 'failed' and error_message set
     */
    it('marks record as failed when retry_count >= max_retries', async () => {
      const record = { id: '1', retry_count: 3, max_retries: 3, status: 'retrying' };
      notifRepo.save.mockResolvedValue(record);
      notifRepo.create.mockReturnValue(record);

      (service as any).transporter = { sendMail: jest.fn().mockRejectedValue(new Error('SMTP error')) };

      await service.sendMail('to@test.com', 'Subject', 'text', undefined, 'user-1', 'request_created');

      const secondSaveCall = notifRepo.save.mock.calls[1][0];
      expect(secondSaveCall.status).toBe('failed');
      expect(secondSaveCall.error_message).toBe('SMTP error');
    });
  });

  // ─── checkFrequency ────────────────────────────────────────────────────────

  describe('checkFrequency (via private access)', () => {
    /**
     * allows send when no frequency record exists (creates one).
     * Input: freqRepo.findOne returns null
     * Output: returns true, freqRepo.save called once
     */
    it('allows send when no frequency record exists', async () => {
      freqRepo.findOne.mockResolvedValue(null);
      freqRepo.create.mockReturnValue({ id_user: 'u1', event_type: 'request_created', channel: 'email' });
      freqRepo.save.mockResolvedValue({});

      const result = await (service as any).checkFrequency('u1', 'request_created', 'email');
      expect(result).toBe(true);
      expect(freqRepo.save).toHaveBeenCalledTimes(1);
    });

    /**
     * resets window and allows send when window has expired.
     * Input: freqRepo.findOne returns record with window_start 2 hours ago
     * Output: returns true, count_in_window reset to 1
     */
    it('resets window and allows send when window has expired', async () => {
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
      const record = { id_user: 'u1', event_type: 'request_created', channel: 'email', count_in_window: 4, window_start: twoHoursAgo, last_sent_at: twoHoursAgo };
      freqRepo.findOne.mockResolvedValue(record);
      freqRepo.save.mockResolvedValue(record);

      const result = await (service as any).checkFrequency('u1', 'request_created', 'email');
      expect(result).toBe(true);
      expect(record.count_in_window).toBe(1);
    });

    /**
     * blocks send when count_in_window >= max per window.
     * Input: freqRepo.findOne returns record within active window at max count
     * Output: returns false
     */
    it('blocks send when count_in_window >= max', async () => {
      process.env.NOTIFICATION_MAX_PER_WINDOW = '5';
      const now = new Date();
      const record = { id_user: 'u1', event_type: 'request_created', channel: 'email', count_in_window: 5, window_start: now, last_sent_at: now };
      freqRepo.findOne.mockResolvedValue(record);

      const result = await (service as any).checkFrequency('u1', 'request_created', 'email');
      expect(result).toBe(false);
    });
  });

  // ─── getInAppNotifications ─────────────────────────────────────────────────

  describe('getInAppNotifications', () => {
    /**
     * returns notifications ordered by created_at DESC.
     * Input: inAppRepo.find returns two items
     * Output: the two items returned as-is
     */
    it('returns notifications for a user', async () => {
      const items = [{ id: 'a' }, { id: 'b' }];
      inAppRepo.find.mockResolvedValue(items);

      const result = await service.getInAppNotifications('user-1');
      expect(result).toEqual(items);
      expect(inAppRepo.find).toHaveBeenCalledWith({
        where: { id_user: 'user-1' },
        order: { created_at: 'DESC' },
      });
    });
  });

  // ─── countUnread ───────────────────────────────────────────────────────────

  describe('countUnread', () => {
    /**
     * returns the unread count from the repository.
     * Input: inAppRepo.count returns 3
     * Output: 3
     */
    it('returns the unread count', async () => {
      inAppRepo.count.mockResolvedValue(3);
      const result = await service.countUnread('user-1');
      expect(result).toBe(3);
    });
  });

  // ─── markAsRead ────────────────────────────────────────────────────────────

  describe('markAsRead', () => {
    /**
     * sets is_read and read_at then saves.
     * Input: inAppRepo.findOne returns a notification
     * Output: the saved notification with is_read=true
     */
    it('marks notification as read', async () => {
      const notif = { id: 'n1', id_user: 'u1', is_read: false, read_at: null };
      inAppRepo.findOne.mockResolvedValue(notif);
      inAppRepo.save.mockResolvedValue({ ...notif, is_read: true });

      const result = await service.markAsRead('n1', 'u1');
      expect(result?.is_read).toBe(true);
      expect(notif.read_at).toBeInstanceOf(Date);
    });

    /**
     * returns null when notification not found or belongs to different user.
     * Input: inAppRepo.findOne returns null
     * Output: null
     */
    it('returns null when notification not found', async () => {
      inAppRepo.findOne.mockResolvedValue(null);
      const result = await service.markAsRead('n1', 'u1');
      expect(result).toBeNull();
    });
  });

  // ─── getConfigByAgency ─────────────────────────────────────────────────────

  describe('getConfigByAgency', () => {
    /**
     * returns existing configs without seeding.
     * Input: configRepo.find returns 8 configs
     * Output: the 8 configs returned directly
     */
    it('returns existing configs', async () => {
      const configs = Array(8).fill({ id: 'c1' });
      configRepo.find.mockResolvedValue(configs);

      const result = await service.getConfigByAgency('agency-1');
      expect(result).toEqual(configs);
      expect(configRepo.save).not.toHaveBeenCalled();
    });

    /**
     * seeds default configs when none exist.
     * Input: configRepo.find returns empty array
     * Output: configRepo.save called with 8 default entries
     */
    it('seeds defaults when no configs exist', async () => {
      configRepo.find.mockResolvedValue([]);
      configRepo.create.mockImplementation((data) => data);
      configRepo.save.mockResolvedValue([]);

      await service.getConfigByAgency('agency-1');
      expect(configRepo.save).toHaveBeenCalledTimes(1);
      const savedArg = configRepo.save.mock.calls[0][0];
      expect(savedArg).toHaveLength(8);
      expect(savedArg[0].email_enabled).toBe(true);
      expect(savedArg[0].in_app_enabled).toBe(true);
    });
  });
});
