import 'package:flutter/material.dart';

import '../../config/env.dart';
import '../../l10n/generated/app_localizations.dart';
import '../../models/conversation.dart';
import '../ui/app_avatar.dart';

// The other side's name as shown: "Deleted account" once it is gone.
String partyName(AppLocalizations l10n, ChatParty party) =>
    party.isDeleted ? l10n.chatDeletedAccount : (party.name ?? '');

// The other side's photo, or their initials.
class PartyAvatar extends StatelessWidget {
  const PartyAvatar({super.key, required this.party, this.size = 48});

  final ChatParty party;
  final double size;

  @override
  Widget build(BuildContext context) {
    final url = party.avatarUrl;
    return AppAvatar(
      name: partyName(AppLocalizations.of(context), party),
      imageUrl: url == null || party.isDeleted ? null : Env.reachable(url),
      size: size,
    );
  }
}
