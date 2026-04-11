/**
 * FileName: notifications.e2e-spec.ts
 * Description: End-to-end integration tests for the Notifications module.
 *              Tests the HTTP endpoints for in-app notifications, per-company
 *              config, and log queries against a real NestJS application context.
 * Authors: Juan Pablo Narchi
 * Last Modification made:
 * 09/04/2026 [Juan Pablo Narchi] Rewritten to cover ST-4, ST-5, ST-7 endpoints.
 */

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { AuthGuard } from 'src/guards/auth.guard';
import { PermissionsGuard } from 'src/guards/permissions.guard';

const mockAuthGuard = { canActivate: jest.fn(() => true) };
const mockPermissionsGuard = { canActivate: jest.fn(() => true) };

const mockService = {
  getInAppNotifications: jest.fn().mockResolvedValue([]),
  countUnread:           jest.fn().mockResolvedValue(0),
  markAsRead:            jest.fn().mockResolvedValue({ id: 'n1', is_read: true }),
  markAllAsRead:         jest.fn().mockResolvedValue(undefined),
  getConfigByAgency:     jest.fn().mockResolvedValue([]),
  createConfig:          jest.fn().mockResolvedValue({}),
  updateConfig:          jest.fn().mockResolvedValue({}),
  getLogs:               jest.fn().mockResolvedValue([]),
};

describe('NotificationsController (e2e)', () => {
  let app: INestApplication;

  /**
   * beforeAll - Bootstraps a NestJS application context with mocked service and guards.
   * Input: None
   * Output: Running application available to all tests.
   */
  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [{ provide: NotificationsService, useValue: mockService }],
    })
      .overrideGuard(AuthGuard).useValue(mockAuthGuard)
      .overrideGuard(PermissionsGuard).useValue(mockPermissionsGuard)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
  });

  /**
   * afterAll - Closes the NestJS application after all tests have run.
   * Input: None
   * Output: Releases all app resources and connections.
   */
  afterAll(async () => { await app.close(); });
  afterEach(() => jest.clearAllMocks());

  // ─── In-App (ST-4) ─────────────────────────────────────────────────────────

  /**
   * GET /notifications/in-app - returns 200 with an array.
   * Input: authenticated request (mocked guard)
   * Output: 200 with []
   */
  it('GET /notifications/in-app → 200', () => {
    return request(app.getHttpServer())
      .get('/notifications/in-app')
      .expect(200)
      .expect([]);
  });

  /**
   * GET /notifications/in-app/unread/count - returns 200 with { count }.
   * Input: authenticated request
   * Output: 200 with { count: 0 }
   */
  it('GET /notifications/in-app/unread/count → 200 with count', () => {
    return request(app.getHttpServer())
      .get('/notifications/in-app/unread/count')
      .expect(200)
      .expect({ count: 0 });
  });

  /**
   * PATCH /notifications/in-app/:id/read - returns 200 with updated notification.
   * Input: notification id param
   * Output: 200 with { id, is_read: true }
   */
  it('PATCH /notifications/in-app/:id/read → 200', () => {
    return request(app.getHttpServer())
      .patch('/notifications/in-app/n1/read')
      .expect(200)
      .expect({ id: 'n1', is_read: true });
  });

  /**
   * PATCH /notifications/in-app/read-all - returns 200 with success message.
   * Input: authenticated request
   * Output: 200 with message
   */
  it('PATCH /notifications/in-app/read-all → 200', () => {
    return request(app.getHttpServer())
      .patch('/notifications/in-app/read-all')
      .expect(200)
      .expect((res) => {
        expect(res.body).toHaveProperty('message');
      });
  });

  // ─── Config (ST-5) ─────────────────────────────────────────────────────────

  /**
   * GET /notifications/config/:travelAgencyId - returns 200 with configs array.
   * Input: travelAgencyId param
   * Output: 200 with []
   */
  it('GET /notifications/config/:id → 200', () => {
    return request(app.getHttpServer())
      .get('/notifications/config/agency-1')
      .expect(200)
      .expect([]);
  });

  /**
   * POST /notifications/config - returns 201 on valid DTO.
   * Input: valid CreateNotificationConfigDto
   * Output: 201
   */
  it('POST /notifications/config → 201', () => {
    return request(app.getHttpServer())
      .post('/notifications/config')
      .send({
        id_travel_agency: 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1',
        event_type: 'request_created',
        email_enabled: true,
        in_app_enabled: true,
      })
      .expect(201);
  });

  /**
   * PATCH /notifications/config/:id - returns 200 on valid DTO.
   * Input: config id + UpdateNotificationConfigDto
   * Output: 200
   */
  it('PATCH /notifications/config/:id → 200', () => {
    return request(app.getHttpServer())
      .patch('/notifications/config/c1')
      .send({ email_enabled: false })
      .expect(200);
  });

  // ─── Logs (ST-7) ───────────────────────────────────────────────────────────

  /**
   * GET /notifications/logs - returns 200 with logs array.
   * Input: optional query params
   * Output: 200 with []
   */
  it('GET /notifications/logs → 200', () => {
    return request(app.getHttpServer())
      .get('/notifications/logs?status=sent')
      .expect(200)
      .expect([]);
  });

  /**
   * GET /notifications/logs - returns 400 when from is an invalid date.
   * Input: from=invalid-date
   * Output: 400 validation error
   */
  it('GET /notifications/logs with invalid date → 400', () => {
    return request(app.getHttpServer())
      .get('/notifications/logs?from=not-a-date')
      .expect(400);
  });
});
