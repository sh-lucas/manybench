import { Controller, Get } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';

@Controller('health')
export class HealthController {
  constructor(private readonly databaseService: DatabaseService) {}

  @Get()
  check(): { status: string; stack: string; db: string } {
    return {
      status: 'ok',
      stack: 'node-nestjs',
      db: this.databaseService.driver,
    };
  }
}
