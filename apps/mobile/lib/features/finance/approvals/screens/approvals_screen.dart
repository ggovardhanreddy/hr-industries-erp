import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class ApprovalsScreen extends StatelessWidget {
  const ApprovalsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Approvals')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Approvals – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
