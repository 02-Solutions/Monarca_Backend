/**
 * FileName: notification-record.entity.ts
 * Description: TypeORM entity for persisting every notification attempt.
 *              Tracks status (pending/sent/retrying/failed), retry count,
 *              error messages, and delivery timestamps for audit and retry logic.
 *              Named NotificationRecord to avoid collision with the global Notification type.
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
import { Request } from 'src/requests/entities/request.entity';

@Entity({ name: 'notification' })
export class NotificationRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'id_user', type: 'uuid' })
  id_user: string;

  @Column({ name: 'id_request', type: 'uuid', nullable: true })
  id_request: string | null;

  @Column({ name: 'event_type', type: 'varchar', length: 100 })
  event_type: string;

  @Column({ name: 'channel', type: 'varchar' })
  channel: string;

  @Column({ name: 'subject', type: 'varchar', length: 255 })
  subject: string;

  @Column({ name: 'body', type: 'text' })
  body: string;

  @Column({ name: 'status', type: 'varchar', default: 'pending' })
  status: string;

  @Column({ name: 'retry_count', type: 'int', default: 0 })
  retry_count: number;

  @Column({ name: 'max_retries', type: 'int', default: 3 })
  max_retries: number;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  error_message: string | null;

  @Column({ name: 'sent_at', type: 'timestamp', nullable: true })
  sent_at: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_user' })
  user: User;

  @ManyToOne(() => Request, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_request' })
  request: Request | null;
}
