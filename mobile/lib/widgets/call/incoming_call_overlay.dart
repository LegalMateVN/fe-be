import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/call.dart';
import '../../router/app_router.dart';
import '../../router/routes.dart';
import '../../state/call_state.dart';
import '../../state/push_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../messenger/party_avatar.dart';
import 'call_round_button.dart';

// "Somebody is calling you" over every screen while the app is open (the
// web's CallRinger), with the phone's ringtone. Mounted once around the
// router, beside the realtime connection it rides on. Picking up opens the
// call screen, which is what joins.
class IncomingCallOverlay extends ConsumerStatefulWidget {
  const IncomingCallOverlay({super.key, required this.child});

  final Widget child;

  @override
  ConsumerState<IncomingCallOverlay> createState() =>
      _IncomingCallOverlayState();
}

class _IncomingCallOverlayState extends ConsumerState<IncomingCallOverlay> {
  GoRouter? _router;
  // The call we are ringing for, so a poll of the same one every few
  // seconds does not start the sound again.
  int? _ringingFor;

  @override
  void initState() {
    super.initState();
    // After the first frame: reading the router while this subtree is
    // first being built would rebuild the widgets above it mid-build.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final router = ref.read(routerProvider);
      _router = router;
      router.routerDelegate.addListener(_onRoute);
    });
  }

  @override
  void dispose() {
    _router?.routerDelegate.removeListener(_onRoute);
    if (_ringingFor != null) ref.read(callRingtoneProvider).stop();
    super.dispose();
  }

  void _onRoute() {
    if (mounted) setState(() {});
  }

  // The call screen carries its own call; the card must not ring over it.
  bool _onCallScreen(CurrentCall call) {
    final path = _router?.currentPath ?? '';
    return Routes.isCall(path, call.conversationSlug);
  }

  void _ring(CurrentCall? call) {
    final id = call?.call.callId;
    if (id == _ringingFor) return;
    final ringtone = ref.read(callRingtoneProvider);
    if (id == null) {
      ringtone.stop();
    } else {
      // The phone's notification for this call (the app was opened by it,
      // or it came while the app was away) goes: this card answers and
      // rings now, and the notification would ring on beside it and stay
      // after the call is picked up.
      unawaited(ref.read(pushNotifierProvider).cancelCall(id));
      ringtone.play();
    }
    _ringingFor = id;
  }

  @override
  Widget build(BuildContext context) {
    final incoming = ref.watch(incomingCallProvider).visible;
    final call = incoming != null && !_onCallScreen(incoming) ? incoming : null;
    // After this frame: starting a sound is not part of building.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _ring(call);
    });
    return Stack(
      children: [
        widget.child,
        if (call != null)
          Positioned.fill(
            child: IncomingCallCard(
              call: call,
              onAnswer: () {
                ref.read(incomingCallProvider.notifier).answered();
                _router?.push(Routes.call(call.conversationSlug));
              },
              onDecline: () =>
                  ref.read(incomingCallProvider.notifier).decline(),
              onLater: () => ref.read(incomingCallProvider.notifier).dismiss(),
            ),
          ),
      ],
    );
  }
}

// The incoming call itself, taking over the screen the way a phone's
// incoming call does: who, about which service, answer or decline.
class IncomingCallCard extends StatelessWidget {
  const IncomingCallCard({
    super.key,
    required this.call,
    required this.onAnswer,
    required this.onDecline,
    required this.onLater,
  });

  final CurrentCall call;
  final VoidCallback onAnswer;
  final VoidCallback onDecline;
  final VoidCallback onLater;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final name = partyName(l10n, call.otherParty);
    return Material(
      key: const Key('call.ringer'),
      color: CallColors.stage,
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(Space.page),
          child: Column(
            children: [
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  key: const Key('call.ringerLater'),
                  onPressed: onLater,
                  child: Text(
                    l10n.callLater,
                    style: const TextStyle(color: Colors.white70),
                  ),
                ),
              ),
              const Spacer(),
              PartyAvatar(party: call.otherParty, size: 112),
              const SizedBox(height: Space.lg),
              Text(
                name,
                textAlign: TextAlign.center,
                style: theme.textTheme.headlineSmall?.copyWith(
                  color: Colors.white,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: Space.xs),
              Text(
                l10n.callIncoming(name),
                textAlign: TextAlign.center,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: Colors.white70,
                ),
              ),
              if (call.serviceName.isNotEmpty) ...[
                const SizedBox(height: Space.xxs),
                Text(
                  call.serviceName,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: Colors.white54,
                  ),
                ),
              ],
              const Spacer(flex: 2),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                children: [
                  CallRoundButton(
                    key: const Key('call.ringerDecline'),
                    icon: Icons.call_end_rounded,
                    label: l10n.callDecline,
                    tone: CallButtonTone.danger,
                    size: 72,
                    onPressed: onDecline,
                  ),
                  CallRoundButton(
                    key: const Key('call.ringerAnswer'),
                    icon: Icons.call_rounded,
                    label: l10n.callAnswer,
                    tone: CallButtonTone.success,
                    size: 72,
                    onPressed: onAnswer,
                  ),
                ],
              ),
              const SizedBox(height: Space.xl),
            ],
          ),
        ),
      ),
    );
  }
}
