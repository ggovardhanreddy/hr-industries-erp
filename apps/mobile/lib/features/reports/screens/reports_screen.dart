import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class ReportsScreen extends StatelessWidget {
  const ReportsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Reports')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Reports – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
