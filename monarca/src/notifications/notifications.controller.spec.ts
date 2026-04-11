/**
 * FileName: notifications.controller.spec.ts
 * Description: Unit tests for NotificationsController. Verifies that each endpoint
 *              correctly delegates to NotificationsService with the right arguments.
 * Authors: Juan Pablo Narchi
 * Last Modification made:
 * 09/04/2026 [Juan Pablo Narchi] Full rewrite to cover ST-4, ST-5, ST-7 endpoints.
 */

import { Test, TestingModule } from '@nestjs/testing';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

const mockService = {
  getInAppNotifications: jest.fn(),
  countUnread:           jest.fn(),
  markAsRead:            jest.fn(),
  markAllAsRead:         jest.fn(),
  getConfigByAgency:     jest.fn(),
  createConfig:          jest.fn(),
  updateConfig:          jest.fn(),
  getLogs:               jest.fn(),
};

const mockReq = { sessionInfo: { id: 'user-uuid' } } as any;

describe('NotificationsController', () => {
  let controller: NotificationsController;

  /**
   * beforeEach - Sets up the testing module with a mocked NotificationsService.
   * Input: None
   * Output: Initializes controller with mock service.
   */
  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [{ provide: NotificationsService, useValue: mockService }],
    }).compile();

    controller = module.get<NotificationsController>(NotificationsController);
  });

  afterEach(() => jest.clearAllMocks());

  /**
   * should be defined - Verifies that NotificationsController is correctly instantiated.
   * Input: None
   * Output: Passes if the controller instance is defined.
   */
  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ─── In-App (ST-4) ─────────────────────────────────────────────────────────

  describe('getInApp', () => {
    /**
     * delegates to service.getInAppNotifications with the session user id.
     * Input: authenticated request
     * Output: result from getInAppNotifications
     */
    it('delegates to getInAppNotifications', async () => {
      mockService.getInAppNotifications.mockResolvedValue([]);
      await controller.getInApp(mockReq);
      expect(mockService.getInAppNotifications).toHaveBeenCalledWith('user-uuid');
    });
  });

  describe('countUnread', () => {
    /**
     * returns { count } from service.countUnread.
     * Input: authenticated request
     * Output: { count: 2 }
     */
    it('returns count wrapped in object', async () => {
      mockService.countUnread.mockResolvedValue(2);
      const result = await controller.countUnread(mockReq);
      expect(result).toEqual({ count: 2 });
    });
  });

  describe('markAsRead', () => {
    /**
     * delegates to service.markAsRead with notif id and session user id.
     * Input: notif id param + authenticated request
     * Output: the updated notification
     */
    it('delegates to markAsRead', async () => {
      const notif = { id: 'n1', is_read: true };
      mockService.markAsRead.mockResolvedValue(notif);
      const result = await controller.markAsRead('n1', mockReq);
      expect(mockService.markAsRead).toHaveBeenCalledWith('n1', 'user-uuid');
      expect(result).toEqual(notif);
    });
  });

  describe('markAllAsRead', () => {
    /**
     * calls service.markAllAsRead and returns success message.
     * Input: authenticated request
     * Output: { message: '...' }
     */
    it('calls markAllAsRead and returns message', async () => {
      mockService.markAllAsRead.mockResolvedValue(undefined);
      const result = await controller.markAllAsRead(mockReq);
      expect(mockService.markAllAsRead).toHaveBeenCalledWith('user-uuid');
      expect(result).toHaveProperty('message');
    });
  });

  // ─── Config (ST-5) ─────────────────────────────────────────────────────────

  describe('getConfig', () => {
    /**
     * delegates to getConfigByAgency with the travel agency id.
     * Input: travelAgencyId param
     * Output: array of configs
     */
    it('delegates to getConfigByAgency', async () => {
      mockService.getConfigByAgency.mockResolvedValue([]);
      await controller.getConfig('agency-1');
      expect(mockService.getConfigByAgency).toHaveBeenCalledWith('agency-1');
    });
  });

  describe('createConfig', () => {
    /**
     * delegates to createConfig with the DTO.
     * Input: CreateNotificationConfigDto
     * Output: the created config
     */
    it('delegates to createConfig', async () => {
      const dto = { id_travel_agency: 'a1', event_type: 'request_created', email_enabled: true, in_app_enabled: true };
      mockService.createConfig.mockResolvedValue(dto);
      const result = await controller.createConfig(dto as any);
      expect(mockService.createConfig).toHaveBeenCalledWith(dto);
      expect(result).toEqual(dto);
    });
  });

  describe('updateConfig', () => {
    /**
     * delegates to updateConfig with id and DTO.
     * Input: config id param + UpdateNotificationConfigDto
     * Output: updated config
     */
    it('delegates to updateConfig', async () => {
      const dto = { email_enabled: false };
      mockService.updateConfig.mockResolvedValue({ id: 'c1', ...dto });
      const result = await controller.updateConfig('c1', dto as any);
      expect(mockService.updateConfig).toHaveBeenCalledWith('c1', dto);
      expect(result).toHaveProperty('id', 'c1');
    });
  });

  // ─── Logs (ST-7) ───────────────────────────────────────────────────────────

  describe('getLogs', () => {
    /**
     * delegates to getLogs with the query DTO.
     * Input: query params as QueryNotificationLogsDto
     * Output: array of NotificationRecord
     */
    it('delegates to getLogs with filters', async () => {
      const query = { status: 'sent' };
      mockService.getLogs.mockResolvedValue([]);
      await controller.getLogs(query as any);
      expect(mockService.getLogs).toHaveBeenCalledWith(query);
    });
  });
});
