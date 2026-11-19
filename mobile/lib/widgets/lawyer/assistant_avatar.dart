import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';

// The AI assistant's round red mark: on the button over the lawyer tabs,
// in the assistant page's header and on its empty conversation.
class AssistantAvatar extends StatelessWidget {
  const AssistantAvatar({super.key, this.size = 40});

  final double size;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [p.brand, p.brandDark],
        ),
        shape: BoxShape.circle,
      ),
      child: Icon(Icons.auto_awesome, color: Colors.white, size: size * 0.45),
    );
  }
}
