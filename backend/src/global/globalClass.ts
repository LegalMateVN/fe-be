import { PageMetaDto } from 'src/common/pagination';

export class ResponseData<D> {
  data: D | D[] | null;
  statusCode: number;
  message: string;
  meta?: PageMetaDto;

  constructor(
    data: D | D[] | null,
    statusCode: number,
    message: string,
    meta?: PageMetaDto,
  ) {
    this.data = data;
    this.statusCode = statusCode;
    this.message = message;
    this.meta = meta;
  }
}
