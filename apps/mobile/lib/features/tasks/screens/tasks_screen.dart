import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class TasksScreen extends StatelessWidget {
  const TasksScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Tasks')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Tasks – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
