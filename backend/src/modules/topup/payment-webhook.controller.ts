import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PaymentProvider } from './enums/topup.enums';
import { TopupService } from './topup.service';

// Called by the gateways, server to server — no login; each body is checked
// against the gateway's signature (TopupService.handleNotification).
@ApiTags('Payment Webhooks')
@Controller('payments')
export class PaymentWebhookController {
  constructor(private readonly topupService: TopupService) {}

  // Registered with PayOS once: npm run payos:webhook -- <public url>.
  @Post('payos/webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'PayOS payment webhook' })
  async payos(@Body() body: unknown): Promise<{ success: true }> {
    if (
      !(await this.topupService.handleNotification(PaymentProvider.PAYOS, body))
    ) {
      throw new BadRequestException('Invalid signature');
    }
    return { success: true };
  }

  // MoMo expects 204 No Content once the IPN is accepted.
  @Post('momo/ipn')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'MoMo IPN (payment result)' })
  async momo(@Body() body: unknown): Promise<void> {
    if (
      !(await this.topupService.handleNotification(PaymentProvider.MOMO, body))
    ) {
      throw new BadRequestException('Invalid signature');
    }
  }
}
