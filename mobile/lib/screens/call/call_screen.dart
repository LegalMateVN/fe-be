import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/call.dart';
import '../../models/conversation.dart';
import '../../router/routes.dart';
import '../../services/call_device.dart';
import '../../services/call_media.dart';
import '../../state/call_state.dart';
import '../../theme/tokens/colors.dart';
import '../../widgets/call/call_lifecycle.dart';
import '../../widgets/call/call_notice.dart';
import '../../widgets/call/call_view.dart';

// A voice / video call (mobile-app.md §8.2, step 7), the web's call
// window (app/call/[slug]): nothing of the app around it. Opening it calls
// or answers; leaving it hangs up.
//
// While it is open the screen stays on, turns sideways with the phone,
// goes dark at the ear on a voice call, and the camera pauses while the
// app is in the background. The chat opens over it without ending the
// call, and the call can shrink to a window over the app (MiniCallWindow),
// which is closing this screen without hanging up.
class CallScreen extends ConsumerStatefulWidget {
  const CallScreen({
    super.key,
    required this.conversationSlug,
    this.withVideo = false,
  });

  final String conversationSlug;
  final bool withVideo;

  @override
  ConsumerState<CallScreen> createState() => _CallScreenState();
}

class _CallScreenState extends ConsumerState<CallScreen> {
  // Read once: a disposing widget may not use ref.
  late final CallDevice _device;
  bool _earMode = false;

  CallArgs get _args =>
      (conversationSlug: widget.conversationSlug, withVideo: widget.withVideo);

  @override
  void initState() {
    super.initState();
    _device = ref.read(callDeviceProvider);
    unawaited(_device.keepScreenOn(true));
    unawaited(_device.allowLandscape(true));
    // Opened again from the small window: the window goes. After this
    // frame, as a provider may not change while the tree is building.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) ref.read(minimizedCallProvider.notifier).restore(_args);
    });
  }

  @override
  void dispose() {
    unawaited(_device.keepScreenOn(false));
    unawaited(_device.allowLandscape(false));
    if (_earMode) unawaited(_device.earMode(false));
    super.dispose();
  }

  // A voice call on the earpiece is held to the ear.
  static bool _atEar(CallState state) =>
      state.joined &&
      !state.videoMode &&
      (state.audioRoute ??
              (state.speakerOn
                  ? CallAudioRoute.speaker
                  : CallAudioRoute.earpiece)) ==
          CallAudioRoute.earpiece;

  Future<void> _hangUp() async {
    final hungUp = await ref.read(callProvider(_args).notifier).hangUp();
    if (hungUp && mounted) await Navigator.of(context).maybePop();
  }

  // The call goes on in a small window over the app; this screen closes.
  void _minimize() {
    ref.read(minimizedCallProvider.notifier).minimize(_args);
    unawaited(Navigator.of(context).maybePop());
  }

  // The room opens over the call (which goes on); its call bar, or Back,
  // comes back here. The room stays upright.
  Future<void> _openChat() async {
    await _device.allowLandscape(false);
    if (!mounted) return;
    await context.push(Routes.conversation(widget.conversationSlug));
    if (mounted) await _device.allowLandscape(true);
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(callProvider(_args));
    final l10n = AppLocalizations.of(context);
    final room = state.room;
    ref.listen(callProvider(_args).select(_atEar), (_, atEar) {
      _earMode = atEar;
      unawaited(_device.earMode(atEar));
    });

    final Widget body;
    if (room == null) {
      body = state.loadError == null
          ? const Center(child: CircularProgressIndicator(color: Colors.white))
          : CallNotice(text: l10n.chatLoadError);
    } else if (state.over) {
      body = CallNotice(
        key: const Key('call.ended'),
        text: room.blockedReason == SendBlockedReason.consultationEnded
            ? l10n.callEndedRoomClosed
            : l10n.callEnded,
      );
    } else if (!room.canCall && room.activeCall == null && !state.joined) {
      body = CallNotice(
        key: const Key('call.blocked'),
        text: room.callBlockedReason == CallBlockedReason.callsUnavailable
            ? l10n.callUnavailable
            : l10n.callNotInProgress,
      );
    } else {
      body = CallLifecycle(
        args: _args,
        child: CallView(
          args: _args,
          onHangUp: _hangUp,
          onChat: _openChat,
          onMinimize: _minimize,
        ),
      );
    }
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        key: const Key('call.screen'),
        backgroundColor: CallColors.stage,
        body: body,
      ),
    );
  }
}
