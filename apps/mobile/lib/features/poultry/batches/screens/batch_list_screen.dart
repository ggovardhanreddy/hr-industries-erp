import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class BatchListScreen extends StatelessWidget {
  const BatchListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Poultry Batches')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Poultry Batches – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
