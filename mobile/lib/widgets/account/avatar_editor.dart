import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/account.dart';
import '../../services/core/api_exception.dart';
import '../../state/account_state.dart';
import '../../state/auth_state.dart';
import '../../state/composer_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../assistant/attach_sheet.dart';
import '../ui/app_avatar.dart';
import '../ui/app_button.dart';
import '../ui/dialogs.dart';
import '../ui/state_views.dart';

// The avatar with "Change" (gallery or camera) and "Remove", checked like
// the web: JPEG, PNG or WEBP, 3 MB at most.
class AvatarEditor extends ConsumerStatefulWidget {
  const AvatarEditor({super.key, required this.profile});

  final UserProfile profile;

  @override
  ConsumerState<AvatarEditor> createState() => _AvatarEditorState();
}

class _AvatarEditorState extends ConsumerState<AvatarEditor> {
  static const _maxBytes = 3 * 1024 * 1024;
  static const _types = {
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'webp': 'image/webp',
  };

  bool _busy = false;
  late String? _url = widget.profile.avatarUrl;

  Future<void> _apply(Future<UserProfile> Function() change) async {
    final l10n = AppLocalizations.of(context);
    setState(() => _busy = true);
    try {
      final updated = await change();
      await ref
          .read(authControllerProvider.notifier)
          .updateUser(
            name: updated.name,
            phone: updated.phone,
            avatarUrl: updated.avatarUrl,
          );
      setState(() => _url = updated.avatarUrl);
    } on ApiException catch (error) {
      if (mounted) showToast(context, errorMessage(l10n, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _change() async {
    final l10n = AppLocalizations.of(context);
    final source = await AttachSheet.show(context, imagesOnly: true);
    if (source == null) return;
    final picker = ref.read(attachmentPickerProvider);
    final file = source == AttachSource.camera
        ? await picker.takePhoto()
        : (await picker.pickImages()).firstOrNull;
    if (file == null || !mounted) return;
    final mimeType = _types[file.name.split('.').last.toLowerCase()];
    if (mimeType == null) {
      showToast(context, l10n.avatarInvalidType);
      return;
    }
    if (file.bytes.length > _maxBytes) {
      showToast(context, l10n.avatarTooLarge);
      return;
    }
    await _apply(
      () => ref
          .read(accountServiceProvider)
          .uploadAvatar(
            bytes: file.bytes,
            fileName: file.name,
            mimeType: mimeType,
          ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    return Row(
      children: [
        Stack(
          alignment: Alignment.center,
          children: [
            AppAvatar(
              name: widget.profile.name,
              imageUrl: _url,
              size: 84,
              solid: true,
              viewable: true,
            ),
            if (_busy)
              const SizedBox.square(
                dimension: 84,
                child: CircularProgressIndicator(strokeWidth: 3),
              ),
          ],
        ),
        const SizedBox(width: Space.md),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              AppButton(
                key: const Key('avatar.change'),
                label: l10n.changeAvatar,
                icon: Icons.photo_camera_outlined,
                variant: AppButtonVariant.outline,
                compact: true,
                expand: false,
                onPressed: _busy ? null : _change,
              ),
              if (_url != null)
                TextButton(
                  key: const Key('avatar.remove'),
                  onPressed: _busy
                      ? null
                      : () => _apply(
                          () => ref.read(accountServiceProvider).removeAvatar(),
                        ),
                  child: Text(
                    l10n.removeAvatar,
                    style: TextStyle(color: p.brand),
                  ),
                ),
              Text(
                l10n.avatarHint,
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ],
          ),
        ),
      ],
    );
  }
}
