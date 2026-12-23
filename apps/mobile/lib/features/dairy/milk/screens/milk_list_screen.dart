import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class MilkListScreen extends StatelessWidget {
  const MilkListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Milk Collection')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Milk Collection – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
