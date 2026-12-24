import {
  BadRequestException,
  Controller,
  Delete,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { UploadsService, type UploadResponse } from './uploads.service';

function parseId(raw: string): number {
  if (!/^[1-9]\d*$/.test(raw)) {
    throw new BadRequestException(`Invalid id: "${raw}"`);
  }
  const id = Number(raw);
  if (!Number.isSafeInteger(id)) {
    throw new BadRequestException(`Invalid id: "${raw}"`);
  }
  return id;
}

@Controller('api/uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post()
  @HttpCode(201)
  upload(
    @Req() req: Request,
    @Headers('x-filename') xFilename?: string,
    @Headers('content-type') contentType?: string,
  ): Promise<UploadResponse> {
    return this.uploadsService.saveUpload(req.body, xFilename, contentType);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id') id: string): Promise<void> {
    await this.uploadsService.deleteUpload(parseId(id));
  }
}
