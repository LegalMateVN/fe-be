import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../services/call_media.dart';
import '../../state/auth_state.dart';
import '../../state/call_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../messenger/party_avatar.dart';
import '../ui/app_avatar.dart';
import 'call_controls.dart';
import 'call_pill.dart';
import 'call_problem_banner.dart';
import 'call_status_text.dart';
import 'call_top_bar.dart';
import 'call_video_stage.dart';
import 'call_voice_view.dart';

// A call in progress, the part of the call screen between "loading" and
// "ended": the pictures (or the other person's photo on a voice call), the
// top bar, the controls, and the short notices (joined / left, weak
// connection, reconnecting).
//
// On a video call with the other side there, the top bar and the controls
// fade after a few seconds without a touch, so the picture has the whole
// screen; a tap brings them back.
class CallView extends ConsumerStatefulWidget {
  const CallView({
    super.key,
    required this.args,
    required this.onHangUp,
    required this.onChat,
    required this.onMinimize,
  });

  final CallArgs args;
  final VoidCallback onHangUp;
  final VoidCallback onChat;
  // The call shrinks to a window over the app (a swipe down on the split
  // pictures or the voice screen, or the top bar's button).
  final VoidCallback onMinimize;

  static const chromeHideDelay = Duration(seconds: 5);
  static const noticeDuration = Duration(seconds: 3);

  @override
  ConsumerState<CallView> createState() => _CallViewState();
}

class _CallViewState extends ConsumerState<CallView> {
  static const _fade = Duration(milliseconds: 200);

  bool _chrome = true;
  Timer? _hideTimer;
  String? _notice;
  Timer? _noticeTimer;

  @override
  void dispose() {
    _hideTimer?.cancel();
    _noticeTimer?.cancel();
    super.dispose();
  }

  // Only a picture is worth the controls going away for.
  static bool _canHide(CallState state) =>
      state.videoMode &&
      state.remotePresent &&
      state.problem == null &&
      state.apiError == null;

  // Any touch keeps the controls up a little longer.
  void _touched() {
    _hideTimer?.cancel();
    if (!_canHide(ref.read(callProvider(widget.args)))) return;
    _hideTimer = Timer(CallView.chromeHideDelay, () {
      if (mounted) setState(() => _chrome = false);
    });
  }

  void _toggleChrome() {
    setState(() => _chrome = !_chrome);
    if (_chrome) _touched();
  }

  void _say(String text) {
    _noticeTimer?.cancel();
    setState(() => _notice = text);
    _noticeTimer = Timer(CallView.noticeDuration, () {
      if (mounted) setState(() => _notice = null);
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final provider = callProvider(widget.args);
    final state = ref.watch(provider);
    final controller = ref.read(provider.notifier);
    final room = state.room!;
    final name = partyName(l10n, room.otherParty);

    ref.listen(provider.select((s) => s.remotePresent), (was, present) {
      if (was == null || was == present || !ref.read(provider).joined) return;
      _say(present ? l10n.callPartyJoined(name) : l10n.callPartyLeft(name));
    });
    ref.listen(provider.select(_canHide), (_, can) {
      if (can) {
        _touched();
      } else {
        _hideTimer?.cancel();
        setState(() => _chrome = true);
      }
    });

    final media = controller.media;
    final video = media != null && state.videoMode;
    final chrome = _chrome || !_canHide(state);
    final padding = MediaQuery.paddingOf(context);
    final consultation = room.activeConsultation;
    CallStatusText status({bool center = false}) => CallStatusText(
      call: state.activeCall,
      partyName: name,
      joined: state.joined,
      endAt: consultation?.endAt,
      closesAt: consultation?.closesAt,
      center: center,
    );
    final problem = switch (state.problem) {
      CallProblem.microphone => l10n.callMicDenied,
      CallProblem.camera => l10n.callCameraDenied,
      CallProblem.failed => l10n.callFailed,
      null =>
        state.apiError?.message ??
            (state.apiError == null ? null : l10n.callFailed),
    };
    final permissionProblem =
        state.problem == CallProblem.microphone ||
        state.problem == CallProblem.camera;
    final link = switch (state.link) {
      CallLink.weak => l10n.callLinkWeak,
      CallLink.reconnecting => l10n.callLinkReconnecting,
      CallLink.good => null,
    };
    final auth = ref.watch(authControllerProvider);
    final me = auth is SignedIn ? auth.user : null;

    Widget fade(Widget child) => AnimatedOpacity(
      opacity: chrome ? 1 : 0,
      duration: _fade,
      child: IgnorePointer(ignoring: !chrome, child: child),
    );

    return Listener(
      onPointerDown: (_) => _touched(),
      child: Stack(
        children: [
          Positioned.fill(
            child: video
                ? CallVideoStage(
                    key: const Key('call.stage'),
                    remotePresent: state.remotePresent,
                    // With the controls gone the small window may go into
                    // the corners; when they come back it moves clear.
                    pipInsets: EdgeInsets.fromLTRB(
                      padding.left + Space.page,
                      padding.top + (chrome ? CallTopBar.height : Space.sm),
                      padding.right + Space.page,
                      padding.bottom +
                          (chrome ? CallControls.height : Space.page),
                    ),
                    onTap: _toggleChrome,
                    onMinimize: widget.onMinimize,
                    local: CallFeedView(
                      video: media.localView(),
                      backdrop: media.localView(),
                      aspect: state.localAspect,
                      cameraOn: state.cameraOn,
                      label: l10n.callYou,
                      placeholder: (size) => AppAvatar(
                        name: me?.name ?? l10n.callYou,
                        imageUrl: me?.avatarUrl,
                        size: size,
                      ),
                    ),
                    remote: CallFeedView(
                      video: media.remoteView(),
                      backdrop: media.remoteView(backdrop: true),
                      aspect: state.remoteAspect,
                      cameraOn: state.remoteVideo,
                      label: name,
                      placeholder: (size) =>
                          PartyAvatar(party: room.otherParty, size: size),
                      badge: state.remoteMuted ? const _MutedBadge() : null,
                    ),
                  )
                : GestureDetector(
                    key: const Key('call.voice'),
                    behavior: HitTestBehavior.opaque,
                    onVerticalDragEnd: (details) {
                      if ((details.primaryVelocity ?? 0) > 300) {
                        widget.onMinimize();
                      }
                    },
                    child: Padding(
                      padding: EdgeInsets.only(
                        top: padding.top + CallTopBar.height,
                        bottom: padding.bottom + CallControls.height,
                      ),
                      child: CallVoiceView(
                        party: room.otherParty,
                        partyName: name,
                        status: status(center: true),
                        serviceName: consultation?.serviceName,
                        remoteMuted: state.remoteMuted,
                      ),
                    ),
                  ),
          ),
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: fade(
              CallTopBar(
                status: status(),
                showTitle: video,
                partyName: name,
                unread: room.unreadCount,
                onChat: widget.onChat,
                onMinimize: widget.onMinimize,
                onSwitchCamera: state.cameraOn ? controller.switchCamera : null,
              ),
            ),
          ),
          Positioned(
            top: padding.top + CallTopBar.height + Space.xs,
            left: Space.page,
            right: Space.page,
            child: Column(
              children: [
                if (link != null)
                  CallPill(
                    key: const Key('call.link'),
                    text: link,
                    icon: state.link == CallLink.reconnecting
                        ? Icons.sync_rounded
                        : Icons.network_check_rounded,
                    color: CallColors.warning,
                  ),
                if (_notice != null) ...[
                  if (link != null) const SizedBox(height: Space.xs),
                  CallPill(key: const Key('call.notice'), text: _notice!),
                ],
              ],
            ),
          ),
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            child: fade(
              Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (problem != null)
                    CallProblemBanner(
                      text: problem,
                      onRetry: !state.joined && state.busy == null
                          ? controller.retry
                          : null,
                      onOpenSettings: permissionProblem
                          ? ref.read(callDeviceProvider).openSettings
                          : null,
                    ),
                  CallControls(
                    joined: state.joined,
                    muted: state.muted,
                    cameraOn: state.cameraOn,
                    videoMode: state.videoMode,
                    speakerOn: state.speakerOn,
                    audioRoute: state.audioRoute,
                    incoming: state.activeCall?.incoming ?? false,
                    ending: state.busy == CallBusy.end,
                    onMute: controller.toggleMute,
                    onCamera: controller.toggleCamera,
                    onAudio: () async {
                      final moved = await controller.changeAudioOutput();
                      if (!moved && mounted) _say(l10n.callNoOtherOutput);
                    },
                    onAudioLongPress: controller.pickAudioOutput,
                    onHangUp: widget.onHangUp,
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// The other side's microphone is off: in the corner of their picture.
class _MutedBadge extends StatelessWidget {
  const _MutedBadge();

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('call.remoteMuted'),
      padding: const EdgeInsets.all(Space.xxs + 2),
      decoration: const BoxDecoration(
        color: CallColors.scrim,
        shape: BoxShape.circle,
      ),
      child: const Icon(Icons.mic_off_rounded, color: Colors.white, size: 16),
    );
  }
}
