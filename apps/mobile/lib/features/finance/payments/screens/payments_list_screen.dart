import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class PaymentsListScreen extends StatelessWidget {
  const PaymentsListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Payments')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Payments – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
