import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MediaFile } from '../../database/entities/media-file.entity';
import { UploadsController } from './uploads.controller';
import { UploadsService } from './uploads.service';

@Module({
  imports: [TypeOrmModule.forFeature([MediaFile])],
  controllers: [UploadsController],
  providers: [UploadsService],
})
export class UploadsModule {}
