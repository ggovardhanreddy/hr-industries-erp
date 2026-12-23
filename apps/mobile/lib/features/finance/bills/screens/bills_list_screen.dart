import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class BillsListScreen extends StatelessWidget {
  const BillsListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Bills & Invoices')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Bills & Invoices – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
