/**
 * FileName: update-notification-config.dto.ts
 * Description: DTO for updating a notification configuration entry.
 * Authors: Juan Pablo Narchi
 * Last Modification made:
 * 09/04/2026 [Juan Pablo Narchi] Created as part of ST-5 notification config endpoints.
 */

import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateNotificationConfigDto {
  @IsOptional()
  @IsBoolean()
  email_enabled?: boolean;

  @IsOptional()
  @IsBoolean()
  in_app_enabled?: boolean;
}
