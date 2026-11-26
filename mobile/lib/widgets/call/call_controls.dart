import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../services/call_media.dart';
import '../../theme/tokens/dimens.dart';
import 'call_round_button.dart';

// The row at the bottom of the call screen: microphone, camera, sound and
// hang up. The camera switch is in the top bar, where phone video calls
// keep it.
//
// The sound button depends on the kind of call. On a voice call it moves
// the sound between the earpiece and the loudspeaker (a long press lists
// every output); on a video call the earpiece is no use, so it picks the
// output (loudspeaker, AirPods, Bluetooth) and shows the current one.
class CallControls extends StatelessWidget {
  const CallControls({
    super.key,
    required this.joined,
    required this.muted,
    required this.cameraOn,
    required this.videoMode,
    required this.speakerOn,
    required this.audioRoute,
    required this.incoming,
    required this.ending,
    required this.onMute,
    required this.onCamera,
    required this.onAudio,
    required this.onAudioLongPress,
    required this.onHangUp,
  });

  final bool joined;
  final bool muted;
  final bool cameraOn;
  final bool videoMode;
  final bool speakerOn;
  final CallAudioRoute? audioRoute;
  // Still ringing for us: the red button declines.
  final bool incoming;
  final bool ending;
  final VoidCallback onMute;
  final VoidCallback onCamera;
  final VoidCallback onAudio;
  final VoidCallback onAudioLongPress;
  final VoidCallback onHangUp;

  // Without the home indicator below it. The small video window stays
  // above.
  static const height = 120.0;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final route =
        audioRoute ??
        (speakerOn ? CallAudioRoute.speaker : CallAudioRoute.earpiece);
    final (IconData audioIcon, String audioLabel) = videoMode
        ? switch (route) {
            CallAudioRoute.bluetooth => (
              Icons.bluetooth_audio_rounded,
              l10n.callOutputBluetooth,
            ),
            CallAudioRoute.headset => (
              Icons.headphones_rounded,
              l10n.callOutputHeadset,
            ),
            CallAudioRoute.earpiece => (
              Icons.phone_in_talk_rounded,
              l10n.callOutputEarpiece,
            ),
            CallAudioRoute.speaker => (
              Icons.volume_up_rounded,
              l10n.callOutputSpeaker,
            ),
          }
        : speakerOn
        ? (Icons.volume_up_rounded, l10n.callSpeakerOff)
        : (Icons.volume_down_rounded, l10n.callSpeakerOn);
    return SafeArea(
      top: false,
      child: Container(
        height: height,
        padding: const EdgeInsets.only(top: Space.sm),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceEvenly,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const SizedBox(width: Space.xxs),
            CallRoundButton(
              key: const Key('call.mute'),
              icon: muted ? Icons.mic_off_rounded : Icons.mic_rounded,
              label: muted ? l10n.callUnmute : l10n.callMute,
              active: muted,
              onPressed: joined ? onMute : null,
            ),
            CallRoundButton(
              key: const Key('call.camera'),
              icon: cameraOn
                  ? Icons.videocam_rounded
                  : Icons.videocam_off_rounded,
              label: cameraOn ? l10n.callCameraOff : l10n.callCameraOn,
              active: !cameraOn,
              onPressed: joined ? onCamera : null,
            ),
            CallRoundButton(
              key: const Key('call.speaker'),
              icon: audioIcon,
              label: audioLabel,
              // Lit when the voice call is on the loudspeaker; a video call
              // shows where the sound is instead.
              active: !videoMode && speakerOn,
              onPressed: joined ? onAudio : null,
              onLongPress: joined ? onAudioLongPress : null,
            ),
            CallRoundButton(
              key: const Key('call.hangUp'),
              icon: Icons.call_end_rounded,
              label: incoming ? l10n.callDecline : l10n.callHangUp,
              tone: CallButtonTone.danger,
              busy: ending,
              onPressed: onHangUp,
            ),
            const SizedBox(width: Space.xxs),
          ],
        ),
      ),
    );
  }
}
