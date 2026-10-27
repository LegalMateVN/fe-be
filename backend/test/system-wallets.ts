import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import { Wallet } from 'src/modules/wallet/entities/wallet.entity';
import { DataSource, In, IsNull, MoreThan, Not } from 'typeorm';

export interface SystemWalletSnapshot {
  restore(): Promise<void>;
}

// The system wallets (ESCROW, PLATFORM_REVENUE) outlive every suite, so a
// suite that deletes its own users and their ledger rows leaves its
// transfers half-recorded: the money is still sitting in a system wallet
// while the top-up or adjustment that funded it is gone, and §6's invariant
// is off by that much for good. Over many runs the development database
// drifts far enough that the admin finance screen shows a permanent red
// warning.
//
// So a suite that moves money through a system wallet takes a snapshot
// before it starts and restores it at the end: the rows it added to those
// wallets go, and the balances go back to what they were. The suite's own
// refunds still run first (that is what they are testing); this only
// removes what the deletions would otherwise strand.
//
// Writing the balances back bypasses the ledger, which is why it belongs in
// a teardown and nowhere else. Safe because the e2e suites run one at a
// time (maxWorkers 1 in test/jest-e2e.json).
export async function snapshotSystemWallets(
  dataSource: DataSource,
): Promise<SystemWalletSnapshot> {
  const wallets = await dataSource.manager.find(Wallet, {
    where: { code: Not(IsNull()) },
  });
  const latest = await dataSource.manager
    .createQueryBuilder(WalletTransaction, 'row')
    .select('MAX(row.id)', 'max')
    .getRawOne<{ max: number | null }>();
  const lastId = latest?.max ?? 0;

  return {
    restore: () =>
      dataSource.transaction(async (manager) => {
        await manager.delete(WalletTransaction, {
          walletId: In(wallets.map((wallet) => wallet.id)),
          id: MoreThan(lastId),
        });
        for (const wallet of wallets) {
          await manager.update(Wallet, wallet.id, {
            balance: wallet.balance,
            pendingBalance: wallet.pendingBalance,
          });
        }
      }),
  };
}
