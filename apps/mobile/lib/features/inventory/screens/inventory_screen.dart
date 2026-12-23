import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class InventoryScreen extends StatelessWidget {
  const InventoryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Inventory')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Inventory – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
