import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsOptional } from 'class-validator';

export class ReorderSessionDto {
  @ApiProperty({
    description:
      'Id phiên chat sẽ đứng ngay TRƯỚC (gần đây hơn) phiên đang kéo, sau khi sắp xếp. Bỏ trống nếu thả lên đầu danh sách.',
    required: false,
  })
  @IsOptional()
  @IsInt()
  prevSessionId?: number;

  @ApiProperty({
    description:
      'Id phiên chat sẽ đứng ngay SAU (cũ hơn) phiên đang kéo, sau khi sắp xếp. Bỏ trống nếu thả xuống cuối danh sách.',
    required: false,
  })
  @IsOptional()
  @IsInt()
  nextSessionId?: number;
}
