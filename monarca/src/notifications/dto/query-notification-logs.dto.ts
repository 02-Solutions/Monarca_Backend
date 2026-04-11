/**
 * FileName: query-notification-logs.dto.ts
 * Description: DTO for querying the notification log with optional filters.
 * Authors: Juan Pablo Narchi
 * Last Modification made:
 * 09/04/2026 [Juan Pablo Narchi] Created as part of ST-7 notification logs endpoint.
 */

import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';

export class QueryNotificationLogsDto {
  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsString()
  eventType?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
