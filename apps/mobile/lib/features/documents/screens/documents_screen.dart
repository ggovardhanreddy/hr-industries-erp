import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class DocumentsScreen extends StatelessWidget {
  const DocumentsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Documents')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Documents – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
