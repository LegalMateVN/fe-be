import { PayOS } from '@payos/node';
import * as dotenv from 'dotenv';

// PayOS setup helpers, run from backend/ with the keys in .env:
//
//   npm run payos:check
//     Checks the keys: creates a 2,000 VND payment link and cancels it at
//     once. Nothing is paid.
//
//   npm run payos:webhook -- https://<public-host>/payments/payos/webhook
//     Registers the webhook URL with PayOS (PayOS calls it once to test it,
//     so the backend must be running and reachable at that URL). Optional —
//     without a webhook, top-ups are still confirmed by asking PayOS.
dotenv.config();

async function main(): Promise<void> {
  const [command, webhookUrl] = process.argv.slice(2);
  const keys = {
    clientId: process.env.PAYOS_CLIENT_ID?.trim(),
    apiKey: process.env.PAYOS_API_KEY?.trim(),
    checksumKey: process.env.PAYOS_CHECKSUM_KEY?.trim(),
  };
  if (!keys.clientId || !keys.apiKey || !keys.checksumKey) {
    throw new Error(
      'Set PAYOS_CLIENT_ID, PAYOS_API_KEY and PAYOS_CHECKSUM_KEY in backend/.env first.',
    );
  }
  const payos = new PayOS({ ...keys, logLevel: 'off' });

  if (command === 'check') {
    const orderCode = Date.now() * 1000;
    const frontend = process.env.FRONTEND_URL ?? 'http://localhost:3001';
    const link = await payos.paymentRequests.create({
      orderCode,
      amount: 2000,
      description: 'LMCHECK',
      returnUrl: `${frontend}/wallet`,
      cancelUrl: `${frontend}/wallet`,
    });
    await payos.paymentRequests.cancel(orderCode, 'LegalMateVN key check');
    console.log(
      `PayOS keys OK — receiving account: ${link.accountName} (${link.accountNumber}). Test link ${orderCode} cancelled.`,
    );
    return;
  }

  if (command === 'webhook') {
    if (!webhookUrl) {
      throw new Error(
        'Usage: npm run payos:webhook -- https://<public-host>/payments/payos/webhook',
      );
    }
    const result = await payos.webhooks.confirm(webhookUrl);
    console.log(`PayOS webhook registered: ${result.webhookUrl}`);
    return;
  }

  throw new Error(
    'Usage: npm run payos:check | npm run payos:webhook -- <url>',
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
