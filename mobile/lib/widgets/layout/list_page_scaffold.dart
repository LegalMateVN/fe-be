import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../theme/tokens/dimens.dart';
import 'bottom_inset.dart';
import 'large_title_header.dart';

// A list tab (mobile-app.md §4.3): large title and round buttons, then the
// search bar, the filter chips, and the list filling the rest.
class ListPageScaffold extends StatelessWidget {
  const ListPageScaffold({
    super.key,
    required this.title,
    required this.body,
    this.actions = const [],
    this.search,
    this.filters,
    this.drawer,
    this.leading,
    this.floatingActionButton,
    this.bottom,
  });

  final String title;
  final List<Widget> actions;
  final Widget? search;
  // Usually a ChipRow; it brings its own side margins.
  final Widget? filters;
  final Widget body;
  final Widget? drawer;
  final Widget? leading;
  final Widget? floatingActionButton;
  // Pinned under the list (the AI assistant's composer).
  final Widget? bottom;

  @override
  Widget build(BuildContext context) => AnnotatedRegion<SystemUiOverlayStyle>(
    // The status bar sits on the plain page, not on a red header: dark
    // icons in the light theme, white in the dark one. Without this the
    // icons keep the white a HeroScaffold tab set, invisible here (seen on
    // the iOS Simulator, mobile-app.md §10).
    value: Theme.of(context).brightness == Brightness.dark
        ? SystemUiOverlayStyle.light
        : SystemUiOverlayStyle.dark,
    child: Scaffold(
      drawer: drawer,
      floatingActionButton: floatingActionButton,
      body: SafeArea(
        bottom: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            LargeTitleHeader(title: title, actions: actions, leading: leading),
            if (search != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(
                  Space.page,
                  0,
                  Space.page,
                  Space.sm,
                ),
                child: search,
              ),
            if (filters != null)
              Padding(
                padding: const EdgeInsets.only(bottom: Space.sm),
                child: filters,
              ),
            Expanded(child: body),
            ?bottom,
          ],
        ),
      ),
    ),
  );
}

// Bottom padding a list needs to clear the floating tab bar and the home
// indicator.
EdgeInsets listPadding(BuildContext context, {double top = 0}) =>
    EdgeInsets.fromLTRB(
      Space.page,
      top,
      Space.page,
      Space.xl + bottomInset(context),
    );
