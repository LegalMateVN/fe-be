import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class RealtimeDeviceDto {
  // The tab's own id (sessionStorage), so each tab gets its own Agora
  // identity instead of kicking the others off.
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  deviceId: string;
}
