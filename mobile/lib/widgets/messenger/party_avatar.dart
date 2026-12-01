import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/conversation.dart';
import '../ui/app_avatar.dart';

// The other side's name as shown: "Deleted account" once it is gone.
String partyName(AppLocalizations l10n, ChatParty party) =>
    party.isDeleted ? l10n.chatDeletedAccount : (party.name ?? '');

// The other side's photo, or their initials.
class PartyAvatar extends StatelessWidget {
  const PartyAvatar({
    super.key,
    required this.party,
    this.size = 48,
    this.viewable = false,
  });

  final ChatParty party;
  // A tap opens the photo full screen (the conversation's details).
  final bool viewable;
  final double size;

  @override
  Widget build(BuildContext context) {
    return AppAvatar(
      name: partyName(AppLocalizations.of(context), party),
      imageUrl: party.isDeleted ? null : party.avatarUrl,
      size: size,
      viewable: viewable,
    );
  }
}
