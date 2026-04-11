/**
 * FileName: create-notification-config.dto.ts
 * Description: DTO for creating a notification configuration entry for a travel agency.
 * Authors: Juan Pablo Narchi
 * Last Modification made:
 * 09/04/2026 [Juan Pablo Narchi] Created as part of ST-5 notification config endpoints.
 */

import { IsBoolean, IsIn, IsNotEmpty, IsUUID } from 'class-validator';
import { EVENT_TYPES } from '../constants/event-types.constants';

export class CreateNotificationConfigDto {
  @IsUUID()
  @IsNotEmpty()
  id_travel_agency: string;

  @IsIn(Object.values(EVENT_TYPES))
  event_type: string;

  @IsBoolean()
  email_enabled: boolean;

  @IsBoolean()
  in_app_enabled: boolean;
}
