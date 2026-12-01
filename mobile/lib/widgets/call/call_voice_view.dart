import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/conversation.dart';
import '../../theme/tokens/dimens.dart';
import '../messenger/party_avatar.dart';
import 'call_status_text.dart';

// A call with no picture (a voice call, or a video call with both cameras
// off): the other person's photo and name in the middle, what the call is
// doing, the consultation it belongs to, and whether they turned their
// microphone off. Shrinks to fit when the phone is sideways.
class CallVoiceView extends StatelessWidget {
  const CallVoiceView({
    super.key,
    required this.party,
    required this.partyName,
    required this.status,
    required this.serviceName,
    required this.remoteMuted,
  });

  final ChatParty party;
  final String partyName;
  final CallStatusText status;
  final String? serviceName;
  final bool remoteMuted;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final serviceName = this.serviceName;
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: Space.xl),
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: ConstrainedBox(
            constraints: BoxConstraints(
              maxWidth: MediaQuery.sizeOf(context).width - Space.xl * 2,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                PartyAvatar(party: party, size: 112),
                const SizedBox(height: Space.lg),
                Text(
                  partyName,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.headlineSmall?.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: Space.xs),
                status,
                if (serviceName != null) ...[
                  const SizedBox(height: Space.xxs),
                  Text(
                    serviceName,
                    textAlign: TextAlign.center,
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: Colors.white54,
                    ),
                  ),
                ],
                if (remoteMuted) ...[
                  const SizedBox(height: Space.sm),
                  Row(
                    key: const Key('call.remoteMuted'),
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        Icons.mic_off_rounded,
                        color: Colors.white70,
                        size: 18,
                      ),
                      const SizedBox(width: Space.xxs),
                      Text(
                        l10n.callPartyMuted(partyName),
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: Colors.white70,
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
