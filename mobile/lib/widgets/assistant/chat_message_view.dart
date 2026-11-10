import 'package:flutter/material.dart';

import '../../models/chat.dart';
import 'answer_bubble.dart';
import 'user_bubble.dart';

// One turn of the conversation.
class ChatMessageView extends StatelessWidget {
  const ChatMessageView({super.key, required this.message});

  final ChatMessage message;

  @override
  Widget build(BuildContext context) => message.isUser
      ? UserBubble(message: message)
      : AnswerBubble(message: message);
}
