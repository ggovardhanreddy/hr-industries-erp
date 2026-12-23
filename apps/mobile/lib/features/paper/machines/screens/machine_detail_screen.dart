import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class MachineDetailScreen extends StatelessWidget {
  final String machineId;
  const MachineDetailScreen({super.key, required this.machineId});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Machine Profile')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Machine Profile – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
