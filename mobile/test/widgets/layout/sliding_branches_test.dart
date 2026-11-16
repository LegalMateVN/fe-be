import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/widgets/layout/sliding_branches.dart';

// The shell's tab container: only the current tab shows once the slide
// settles, the new tab slides in from the side it sits on, and every tab
// keeps its state across switches.
void main() {
  Widget tabs(int index) => MaterialApp(
    home: SlidingBranches(
      currentIndex: index,
      children: [for (var i = 0; i < 3; i++) _Counter(key: Key('tab$i'))],
    ),
  );

  testWidgets('shows the current tab and keeps every tab state', (
    tester,
  ) async {
    await tester.pumpWidget(tabs(0));
    await tester.tap(find.byKey(const Key('tab0')));
    await tester.pump();
    expect(find.text('0:1'), findsOneWidget);

    await tester.pumpWidget(tabs(2));
    await tester.pumpAndSettle();
    expect(find.text('2:0'), findsOneWidget);
    expect(find.text('0:1'), findsNothing); // offstage

    await tester.pumpWidget(tabs(0));
    await tester.pumpAndSettle();
    expect(find.text('0:1'), findsOneWidget); // state kept
  });

  testWidgets('a tab to the right slides in from the right', (tester) async {
    await tester.pumpWidget(tabs(0));
    await tester.pumpWidget(tabs(1));
    await tester.pump(SlidingBranches.duration ~/ 4);
    expect(tester.getTopLeft(find.byKey(const Key('tab1'))).dx, greaterThan(0));
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(find.byKey(const Key('tab1'))).dx, 0);

    await tester.pumpWidget(tabs(0));
    await tester.pump(SlidingBranches.duration ~/ 4);
    expect(tester.getTopLeft(find.byKey(const Key('tab0'))).dx, lessThan(0));
    await tester.pumpAndSettle();
  });
}

class _Counter extends StatefulWidget {
  const _Counter({super.key});

  @override
  State<_Counter> createState() => _CounterState();
}

class _CounterState extends State<_Counter> {
  int _n = 0;

  @override
  Widget build(BuildContext context) => GestureDetector(
    onTap: () => setState(() => _n++),
    child: ColoredBox(
      color: Colors.white,
      child: Center(
        child: Text('${(widget.key! as ValueKey<String>).value[3]}:$_n'),
      ),
    ),
  );
}
