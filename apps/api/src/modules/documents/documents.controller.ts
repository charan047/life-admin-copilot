import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Query } from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { DocumentsService } from './documents.service';
import type { AuthedRequest } from '../../infrastructure/auth/clerk';
import { ClerkAuthGuard } from '../../infrastructure/auth/clerk';

@Controller('v1/documents')
@UseGuards(ClerkAuthGuard)
export class DocumentsController {
  constructor(private readonly docs: DocumentsService) {}

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  async upload(@Req() req: AuthedRequest, @UploadedFile() file: unknown) {
    if (!file) throw new BadRequestException('Missing file');
    if (!req.clerkAuth) throw new BadRequestException('Missing auth context');
    return this.docs.upload(req.clerkAuth, file);
  }

  @Patch(':id/confirm')
  async confirmReturn(
    @Req() req: AuthedRequest,
    @Param('id') id: string,
    @Body() body: { returnBy?: string },
  ) {
    if (!req.clerkAuth) throw new BadRequestException('Missing auth context');
    return this.docs.confirmReturn(req.clerkAuth, id, body);
  }

  @Get(':id')
  async getOne(@Req() req: AuthedRequest, @Param('id') id: string) {
    if (!req.clerkAuth) throw new BadRequestException('Missing auth context');
    return this.docs.getById(req.clerkAuth, id);
  }

  @Get(':id/view-url')
  async viewUrl(@Req() req: AuthedRequest, @Param('id') id: string) {
    if (!req.clerkAuth) throw new BadRequestException('Missing auth context');
    return this.docs.getViewUrl(req.clerkAuth, id);
  }

  @Get()
  async list(
    @Req() req: AuthedRequest,
    @Query('timeline') timeline?: string,
    @Query('preview') preview?: string,
  ) {
    if (!req.clerkAuth) throw new BadRequestException('Missing auth context');

    const timelineOnlyMedia = timeline === '1' || timeline === 'true';
    const includePreviewUrl = preview === '1' || preview === 'true';

    return this.docs.list(req.clerkAuth, {
      timelineOnlyMedia,
      includePreviewUrl,
    });
  }
}
