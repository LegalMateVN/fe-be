import { ApiProperty } from '@nestjs/swagger';

export class PageMetaDto {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;

  constructor(params: { page: number; limit: number; total: number }) {
    this.page = params.page;
    this.limit = params.limit;
    this.total = params.total;
    this.totalPages = Math.max(1, Math.ceil(params.total / params.limit));
  }
}
