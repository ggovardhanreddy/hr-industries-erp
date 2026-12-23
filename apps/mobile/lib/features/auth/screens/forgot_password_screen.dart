import 'package:flutter/material.dart';
import '../../../shared/screens/main_scaffold.dart';

class ForgotPasswordScreen extends StatelessWidget {
  const ForgotPasswordScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Forgot Password')),
      drawer: const SizedBox.shrink(),
      body: const Center(
        child: Text('Forgot Password – Coming Soon', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}
