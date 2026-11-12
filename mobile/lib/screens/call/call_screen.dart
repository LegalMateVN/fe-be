import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/call.dart';
import '../../state/call_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/call/call_clock.dart';
import '../../widgets/call/call_round_button.dart';
import '../../widgets/messenger/party_avatar.dart';

const _background = Color(0xFF111113);

// A voice / video call (mobile-app.md §8.2, step 7), the web's call
// window (app/call/[slug]): nothing of the app around it, the other person
// fills the screen and we sit in the corner. Opening it calls or answers;
// leaving it hangs up.
class CallScreen extends ConsumerWidget {
  const CallScreen({
    super.key,
    required this.conversationSlug,
    this.withVideo = false,
  });

  final String conversationSlug;
  final bool withVideo;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final args = (conversationSlug: conversationSlug, withVideo: withVideo);
    final state = ref.watch(callProvider(args));
    final controller = ref.read(callProvider(args).notifier);
    final l10n = AppLocalizations.of(context);
    final room = state.room;

    Future<void> hangUp() async {
      if (await controller.hangUp() && context.mounted) {
        Navigator.of(context).maybePop();
      }
    }

    final Widget body;
    if (room == null) {
      body = state.loadError == null
          ? const Center(child: CircularProgressIndicator(color: Colors.white))
          : _Notice(text: l10n.chatLoadError);
    } else if (state.over) {
      body = _Notice(key: const Key('call.ended'), text: l10n.callEnded);
    } else if (!room.canCall && room.activeCall == null && !state.joined) {
      body = _Notice(
        key: const Key('call.blocked'),
        text: room.callBlockedReason == CallBlockedReason.callsUnavailable
            ? l10n.callUnavailable
            : l10n.callNotInProgress,
      );
    } else {
      body = _CallView(
        args: args,
        state: state,
        partyName: partyName(l10n, room.otherParty),
        onHangUp: hangUp,
      );
    }
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        key: const Key('call.screen'),
        backgroundColor: _background,
        body: body,
      ),
    );
  }
}

class _CallView extends ConsumerWidget {
  const _CallView({
    required this.args,
    required this.state,
    required this.partyName,
    required this.onHangUp,
  });

  final CallArgs args;
  final CallState state;
  final String partyName;
  final VoidCallback onHangUp;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final controller = ref.read(callProvider(args).notifier);
    final media = controller.media;
    final room = state.room!;
    final call = state.activeCall;
    final showRemote = state.remoteVideo && media != null;
    final problem = switch (state.problem) {
      CallProblem.microphone => l10n.callMicDenied,
      CallProblem.camera => l10n.callCameraDenied,
      CallProblem.failed => l10n.callFailed,
      null =>
        state.apiError?.message ??
            (state.apiError == null ? null : l10n.callFailed),
    };

    final status = CallTicker(
      active: call != null,
      builder: (context, now) => Text(
        callStatusText(
          l10n,
          call,
          partyName: partyName,
          joined: state.joined,
          now: now,
        ),
        key: const Key('call.status'),
        textAlign: TextAlign.center,
        style: theme.textTheme.bodyMedium?.copyWith(color: Colors.white70),
      ),
    );

    return Stack(
      children: [
        // The other person, as big as the screen allows.
        if (showRemote) Positioned.fill(child: media.remoteView()),
        SafeArea(
          child: Column(
            children: [
              if (showRemote)
                Padding(
                  padding: const EdgeInsets.all(Space.page),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: Colors.black54,
                        borderRadius: BorderRadius.circular(Radii.pill),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: Space.sm,
                          vertical: Space.xxs,
                        ),
                        child: Text(
                          partyName,
                          style: theme.textTheme.labelMedium?.copyWith(
                            color: Colors.white,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              Expanded(
                child: showRemote
                    ? const SizedBox.shrink()
                    : Center(
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: Space.xl,
                          ),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              PartyAvatar(party: room.otherParty, size: 112),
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
                              if (room.activeConsultation != null) ...[
                                const SizedBox(height: Space.xxs),
                                Text(
                                  room.activeConsultation!.serviceName,
                                  textAlign: TextAlign.center,
                                  style: theme.textTheme.bodySmall?.copyWith(
                                    color: Colors.white54,
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
              ),
              // Over a picture the status needs a backing to be read.
              if (showRemote)
                Padding(
                  padding: const EdgeInsets.only(bottom: Space.sm),
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: Colors.black54,
                      borderRadius: BorderRadius.circular(Radii.pill),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: Space.sm,
                        vertical: Space.xxs,
                      ),
                      child: status,
                    ),
                  ),
                ),
              if (problem != null)
                _ProblemBanner(
                  text: problem,
                  onRetry: !state.joined && state.busy == null
                      ? controller.retry
                      : null,
                ),
              _Controls(
                state: state,
                controller: controller,
                onHangUp: onHangUp,
              ),
            ],
          ),
        ),
        // Ourselves, in the corner, only while our camera is on.
        if (state.cameraOn && media != null)
          Positioned(
            top: MediaQuery.paddingOf(context).top + Space.page,
            right: Space.page,
            width: 112,
            height: 160,
            child: ClipRRect(
              key: const Key('call.selfView'),
              borderRadius: BorderRadius.circular(Radii.md),
              child: ColoredBox(color: Colors.black, child: media.localView()),
            ),
          ),
      ],
    );
  }
}

class _Controls extends StatelessWidget {
  const _Controls({
    required this.state,
    required this.controller,
    required this.onHangUp,
  });

  final CallState state;
  final CallController controller;
  final VoidCallback onHangUp;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final joined = state.joined;
    final incoming = state.activeCall?.incoming ?? false;
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        Space.xxs,
        Space.md,
        Space.xxs,
        Space.xl,
      ),
      child: Wrap(
        alignment: WrapAlignment.center,
        // Five buttons (with the flip one) fit one row on a 360 dp phone.
        spacing: Space.xxs,
        runSpacing: Space.md,
        children: [
          CallRoundButton(
            key: const Key('call.mute'),
            icon: state.muted ? Icons.mic_off_rounded : Icons.mic_rounded,
            label: state.muted ? l10n.callUnmute : l10n.callMute,
            active: state.muted,
            onPressed: joined ? controller.toggleMute : null,
          ),
          CallRoundButton(
            key: const Key('call.camera'),
            icon: state.cameraOn
                ? Icons.videocam_rounded
                : Icons.videocam_off_rounded,
            label: state.cameraOn ? l10n.callCameraOff : l10n.callCameraOn,
            active: !state.cameraOn,
            onPressed: joined ? controller.toggleCamera : null,
          ),
          if (state.cameraOn)
            CallRoundButton(
              key: const Key('call.flip'),
              icon: Icons.cameraswitch_rounded,
              label: l10n.callSwitchCamera,
              onPressed: controller.switchCamera,
            ),
          CallRoundButton(
            key: const Key('call.speaker'),
            icon: state.speakerOn
                ? Icons.volume_up_rounded
                : Icons.volume_down_rounded,
            label: state.speakerOn ? l10n.callSpeakerOff : l10n.callSpeakerOn,
            active: state.speakerOn,
            onPressed: joined ? controller.toggleSpeaker : null,
          ),
          CallRoundButton(
            key: const Key('call.hangUp'),
            icon: Icons.call_end_rounded,
            label: incoming ? l10n.callDecline : l10n.callHangUp,
            tone: CallButtonTone.danger,
            busy: state.busy == CallBusy.end,
            onPressed: onHangUp,
          ),
        ],
      ),
    );
  }
}

class _ProblemBanner extends StatelessWidget {
  const _ProblemBanner({required this.text, this.onRetry});

  final String text;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Container(
      key: const Key('call.problem'),
      width: double.infinity,
      margin: const EdgeInsets.symmetric(horizontal: Space.page),
      padding: const EdgeInsets.symmetric(
        horizontal: Space.md,
        vertical: Space.sm,
      ),
      decoration: BoxDecoration(
        color: const Color(0xE6B42318),
        borderRadius: BorderRadius.circular(Radii.sm),
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(
              text,
              style: Theme.of(context).textTheme.bodySmall
                  ?.copyWith(color: Colors.white),
            ),
          ),
          if (onRetry != null)
            TextButton(
              key: const Key('call.retry'),
              onPressed: onRetry,
              child: Text(
                l10n.callRetry,
                style: const TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
        ],
      ),
    );
  }
}

// One line in the middle of the dark screen (ended, not callable), with
// the way back.
class _Notice extends StatelessWidget {
  const _Notice({super.key, required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return SafeArea(
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(Space.xl),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                text,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodyLarge
                    ?.copyWith(color: Colors.white),
              ),
              const SizedBox(height: Space.lg),
              OutlinedButton(
                key: const Key('call.back'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: const BorderSide(color: Colors.white54),
                  shape: const StadiumBorder(),
                ),
                onPressed: () => Navigator.of(context).maybePop(),
                child: Text(l10n.callBack),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
