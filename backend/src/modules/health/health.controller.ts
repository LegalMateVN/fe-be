import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';

interface HealthStatus {
  status: 'ok';
  service: string;
  environment: string;
}

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @SkipThrottle()
  @Get()
  @ApiOperation({ summary: 'Check whether the API is up and reachable' })
  check(): ResponseData<HealthStatus> {
    const data: HealthStatus = {
      status: 'ok',
      service: 'AI Legal Chatbot API',
      environment: process.env.NODE_ENV ?? 'development',
    };

    return new ResponseData<HealthStatus>(data, HttpStatus.OK, HttpMessage.OK);
  }
}
