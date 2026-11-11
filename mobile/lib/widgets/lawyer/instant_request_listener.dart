import 'package:flutter/material.dart';

// Wraps every tab of the lawyer area (LawyerShell) so an incoming instant
// consultation request shows its dialog on any screen, like the web's
// incoming-instant-request.tsx. Step 8a (Hoàng, mobile-app.md §11) fills
// it in by polling; the realtime hint and push (Hùng) only refresh it.
class InstantRequestListener extends StatelessWidget {
  const InstantRequestListener({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => child;
}
