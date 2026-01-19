import {
  BadRequestException,
  Controller,
  Get,
  Post,
  UploadedFile,
  UseInterceptors,
  Patch,
  Body,
  Param,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DocumentsService } from './documents.service';

@Controller('v1/documents')
export class DocumentsController {
  constructor(private readonly docs: DocumentsService) {}

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  async upload(@UploadedFile() file: unknown) {
    if (!file) throw new BadRequestException('Missing file');
    return this.docs.upload(file);
  }
  @Patch(':id/confirm')
  async confirmReturn(
    @Param('id') id: string,
    @Body() body: { returnBy?: string },
  ) {
    return this.docs.confirmReturn(id, body);
  }

  @Get(':id')
  async getOne(@Param('id') id: string) {
    return this.docs.getById(id);
  }

  @Get(':id/view-url')
  async viewUrl(@Param('id') id: string) {
    return this.docs.getViewUrl(id);
  }

  @Get()
  async list() {
    return this.docs.list();
  }
}
