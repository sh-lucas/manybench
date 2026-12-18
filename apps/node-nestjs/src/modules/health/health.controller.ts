import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../database/database.service';

@ApiTags('health')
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
