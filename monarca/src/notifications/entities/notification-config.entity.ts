/**
 * FileName: notification-config.entity.ts
 * Description: TypeORM entity for per-travel-agency notification configuration.
 *              Stores which notification channels (email, in-app) are enabled
 *              for each event type per company.
 * Authors: Juan Pablo Narchi
 * Last Modification made:
 * 09/04/2026 [Juan Pablo Narchi] Created as part of ST-1 notification system implementation.
 */

import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
} from 'typeorm';
import { TravelAgency } from 'src/travel-agencies/entities/travel-agency.entity';

@Entity({ name: 'notification_config' })
@Unique(['id_travel_agency', 'event_type'])
export class NotificationConfig {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_travel_agency', type: 'uuid' })
  id_travel_agency: string;

  @Column({ name: 'event_type', type: 'varchar', length: 100 })
  event_type: string;

  @Column({ name: 'email_enabled', type: 'boolean', default: true })
  email_enabled: boolean;

  @Column({ name: 'in_app_enabled', type: 'boolean', default: true })
  in_app_enabled: boolean;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updated_at: Date;

  @ManyToOne(() => TravelAgency, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_travel_agency' })
  travel_agency: TravelAgency;
}
