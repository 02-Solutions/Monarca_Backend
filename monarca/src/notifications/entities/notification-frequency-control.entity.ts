/**
 * FileName: notification-frequency-control.entity.ts
 * Description: TypeORM entity for anti-spam sliding-window frequency control.
 *              Tracks how many notifications were sent per user/event/channel
 *              combination within the current time window.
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
  Unique,
} from 'typeorm';
import { User } from 'src/users/entities/user.entity';

@Entity({ name: 'notification_frequency_control' })
@Unique(['id_user', 'event_type', 'channel'])
export class NotificationFrequencyControl {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_user', type: 'uuid' })
  id_user: string;

  @Column({ name: 'event_type', type: 'varchar', length: 100 })
  event_type: string;

  @Column({ name: 'channel', type: 'varchar' })
  channel: string;

  @Column({ name: 'last_sent_at', type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  last_sent_at: Date;

  @Column({ name: 'count_in_window', type: 'int', default: 1 })
  count_in_window: number;

  @Column({ name: 'window_start', type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  window_start: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_user' })
  user: User;
}
