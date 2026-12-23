import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class BatchDetailScreen extends StatelessWidget {
  final String batchId;
  const BatchDetailScreen({super.key, required this.batchId});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Batch Profile')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Batch Profile – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
