/**
 * FileName: in-app-notification.entity.ts
 * Description: TypeORM entity for in-app notifications delivered to users inside
 *              the platform. Tracks read/unread status and the associated
 *              NotificationRecord for full audit traceability.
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
} from 'typeorm';
import { User } from 'src/users/entities/user.entity';
import { NotificationRecord } from './notification-record.entity';

@Entity({ name: 'in_app_notification' })
export class InAppNotification {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_user', type: 'uuid' })
  id_user: string;

  @Column({ name: 'id_notification', type: 'uuid' })
  id_notification: string;

  @Column({ name: 'title', type: 'varchar', length: 255 })
  title: string;

  @Column({ name: 'message', type: 'text' })
  message: string;

  @Column({ name: 'is_read', type: 'boolean', default: false })
  is_read: boolean;

  @Column({ name: 'read_at', type: 'timestamp', nullable: true })
  read_at: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_user' })
  user: User;

  @ManyToOne(() => NotificationRecord, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_notification' })
  notification: NotificationRecord;
}
