import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/widgets/layout/keyboard_dismiss.dart';

void main() {
  Widget app({Widget? besideField}) => MaterialApp(
    scrollBehavior: const AppScrollBehavior(),
    builder: (_, child) => DismissKeyboardOnTapOutside(child: child!),
    home: Scaffold(
      body: Column(
        children: [
          Expanded(
            child: ListView(
              key: const Key('list'),
              children: [
                for (var i = 0; i < 40; i++)
                  SizedBox(height: 60, child: Text('row $i')),
              ],
            ),
          ),
          TextFieldTapRegion(
            child: Row(
              children: [
                const Expanded(child: TextField(key: Key('field'))),
                ?besideField,
              ],
            ),
          ),
        ],
      ),
    ),
  );

  bool fieldFocused(WidgetTester tester) =>
      tester.widget<EditableText>(find.byType(EditableText)).focusNode.hasFocus;

  testWidgets('a tap outside the field puts the keyboard away', (
    tester,
  ) async {
    await tester.pumpWidget(app());
    await tester.tap(find.byKey(const Key('field')));
    await tester.pump();
    expect(fieldFocused(tester), isTrue);

    await tester.tap(find.text('row 1'));
    await tester.pump();
    expect(fieldFocused(tester), isFalse);
  });

  testWidgets('dragging the list puts the keyboard away', (tester) async {
    await tester.pumpWidget(app());
    await tester.tap(find.byKey(const Key('field')));
    await tester.pump();

    await tester.drag(find.byKey(const Key('list')), const Offset(0, 200));
    await tester.pumpAndSettle();
    expect(fieldFocused(tester), isFalse);
  });

  testWidgets('a button next to the field keeps the keyboard up', (
    tester,
  ) async {
    var pressed = 0;
    await tester.pumpWidget(
      app(
        besideField: IconButton(
          key: const Key('send'),
          icon: const Icon(Icons.send),
          onPressed: () => pressed++,
        ),
      ),
    );
    await tester.tap(find.byKey(const Key('field')));
    await tester.pump();

    await tester.tap(find.byKey(const Key('send')));
    await tester.pump();
    expect(pressed, 1);
    expect(fieldFocused(tester), isTrue);
  });
}
