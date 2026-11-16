import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

// A GoRoute whose page slides in from the right and back out to the right
// (theme's pageTransitionsTheme: the iOS slide with swipe-back from the
// left edge, on every platform).
//
// go_router only uses MaterialPage when it finds a MaterialApp above the
// router by exact type; with the Material library moving out of the Flutter
// SDK it can miss it and fall back to NoTransitionPage, so pages switched
// with no animation at all. Building the MaterialPage here doesn't depend on
// that lookup.
GoRoute slideRoute({
  required String path,
  required GoRouterWidgetBuilder builder,
  List<RouteBase> routes = const [],
}) => GoRoute(
  path: path,
  routes: routes,
  pageBuilder: (context, state) => MaterialPage<void>(
    key: state.pageKey,
    name: state.name ?? state.path,
    arguments: state.extra,
    restorationId: state.pageKey.value,
    child: builder(context, state),
  ),
);
