import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class MachineListScreen extends StatelessWidget {
  const MachineListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Paper Machines')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Paper Machines – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
