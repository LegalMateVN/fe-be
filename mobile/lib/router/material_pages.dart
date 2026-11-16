import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

// go_router 18 picks a route's page type by looking for a MaterialApp above
// it, but the MaterialApp it looks for is package:material_ui's, not the
// SDK's one this app is built with (Flutter 3.47 is midway through moving
// Material out of the SDK). Finding none, it falls back to NoTransitionPage:
// every pushed page appeared at once, on Android and iOS alike (Hoàng
// 2026-11-16). This builds those pages as MaterialPage instead, so they
// follow the theme's pageTransitionsTheme. Shell routes are left alone:
// their tabs switch with AreaShell's fade.
List<RouteBase> withMaterialPages(List<RouteBase> routes) => [
  for (final route in routes)
    if (route case GoRoute(:final builder?, pageBuilder: null))
      GoRoute(
        path: route.path,
        name: route.name,
        parentNavigatorKey: route.parentNavigatorKey,
        redirect: route.redirect,
        metadata: route.metadata,
        onExit: route.onExit,
        caseSensitive: route.caseSensitive,
        routes: withMaterialPages(route.routes),
        pageBuilder: (context, state) => MaterialPage<void>(
          key: state.pageKey,
          name: state.name ?? state.path,
          arguments: {...state.pathParameters, ...state.uri.queryParameters},
          restorationId: state.pageKey.value,
          child: Builder(builder: (context) => builder(context, state)),
        ),
      )
    else
      route,
];
