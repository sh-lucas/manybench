import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Order } from './order.entity';

@Entity({ name: 'users' })
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'varchar', length: 64 })
  region: string;

  @Column({ type: 'varchar', length: 32 })
  tier: string;

  @Column({ name: 'created_at', type: 'varchar', length: 64 })
  createdAt: string | Date;

  @OneToMany(() => Order, (order) => order.user)
  orders: Order[];
}
