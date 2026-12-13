import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../core/constants/app_strings.dart';

class AddCardScreen extends StatefulWidget {
  const AddCardScreen({super.key});

  @override
  State<AddCardScreen> createState() => _AddCardScreenState();
}

class _AddCardScreenState extends State<AddCardScreen> {
  final _formKey = GlobalKey<FormState>();
  final _cardNumberController = TextEditingController();
  final _expiryController = TextEditingController();
  final _cvvController = TextEditingController();
  final _holderController = TextEditingController();

  String _selectedCountry = 'Egypt';
  bool _saveForFuture = true;

  static const _countries = [
    ('Egypt', 'مصر', 'Egypt'),
    ('Saudi Arabia', 'السعودية', 'Saudi Arabia'),
    ('UAE', 'الإمارات', 'UAE'),
    ('Kuwait', 'الكويت', 'Kuwait'),
    ('Qatar', 'قطر', 'Qatar'),
  ];

  @override
  void dispose() {
    _cardNumberController.dispose();
    _expiryController.dispose();
    _cvvController.dispose();
    _holderController.dispose();
    super.dispose();
  }

  void _saveCard() {
    if (!_formKey.currentState!.validate()) return;

    final digits = _cardNumberController.text.replaceAll(RegExp(r'\s+'), '');
    final last4 = digits.length >= 4 ? digits.substring(digits.length - 4) : digits;

    context.pop({
      'last4': last4,
      'holder': _holderController.text.trim(),
      'expiry': _expiryController.text.trim(),
      'country': _selectedCountry,
      'saveForFuture': _saveForFuture,
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isAr = AppStrings.isArabic(context);

    return Scaffold(
      appBar: AppBar(
        centerTitle: true,
        title: Text(
          isAr ? 'إضافة بطاقة' : 'Add Card',
          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 17),
        ),
        leading: IconButton(
          icon: Icon(AppStrings.backIcon(context), size: 20),
          onPressed: () => context.pop(),
        ),
      ),
      body: SafeArea(
        child: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.all(20),
            children: [
              // Navy Banner
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                decoration: BoxDecoration(
                  color: const Color(0xFF0F172A),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.credit_card_rounded,
                      color: Colors.white,
                      size: 22,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        isAr
                            ? 'يُرجى إضافة بطاقة ائتمان أو سحب آلي'
                            : 'Please add a credit or debit card',
                        style: const TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.w600,
                          fontSize: 13.5,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              Text(
                isAr ? 'جميع الحقول مطلوبة' : 'All fields are required',
                style: TextStyle(fontSize: 12, color: theme.hintColor),
              ),
              const SizedBox(height: 16),

              // Card Number
              Text(
                isAr ? 'رقم البطاقة' : 'Card Number',
                style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
              ),
              const SizedBox(height: 6),
              TextFormField(
                controller: _cardNumberController,
                keyboardType: TextInputType.number,
                textDirection: TextDirection.ltr,
                decoration: const InputDecoration(
                  hintText: '1111 2222 3333 4444',
                ),
                validator: (v) {
                  final clean = (v ?? '').replaceAll(RegExp(r'\s+'), '');
                  if (clean.length < 12) {
                    return isAr
                        ? 'يجب إدخال رقم البطاقة بشكل صحيح'
                        : 'Please enter a valid card number';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 14),

              // Expiry & CVV
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          isAr ? 'تاريخ الانتهاء' : 'Expiry Date',
                          style: const TextStyle(
                            fontWeight: FontWeight.w600,
                            fontSize: 13,
                          ),
                        ),
                        const SizedBox(height: 6),
                        TextFormField(
                          controller: _expiryController,
                          keyboardType: TextInputType.datetime,
                          textDirection: TextDirection.ltr,
                          decoration: InputDecoration(
                            hintText: isAr ? 'شهر / سنة' : 'MM / YY',
                          ),
                          validator: (v) => (v == null || v.trim().length < 4)
                              ? (isAr ? 'مطلوب' : 'Required')
                              : null,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'CVV',
                          style: TextStyle(
                            fontWeight: FontWeight.w600,
                            fontSize: 13,
                          ),
                        ),
                        const SizedBox(height: 6),
                        TextFormField(
                          controller: _cvvController,
                          keyboardType: TextInputType.number,
                          obscureText: true,
                          maxLength: 4,
                          textDirection: TextDirection.ltr,
                          decoration: const InputDecoration(
                            hintText: 'CVV',
                            counterText: '',
                          ),
                          validator: (v) => (v == null || v.trim().length < 3)
                              ? (isAr ? 'مطلوب' : 'Required')
                              : null,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),

              // Cardholder Name
              Text(
                isAr ? 'اسم حامل البطاقة' : 'Cardholder Name',
                style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
              ),
              const SizedBox(height: 6),
              TextFormField(
                controller: _holderController,
                decoration: InputDecoration(
                  hintText: isAr
                      ? 'الاسم المدون على البطاقة'
                      : 'Name as shown on card',
                ),
                validator: (v) => (v == null || v.trim().isEmpty)
                    ? (isAr ? 'مطلوب' : 'Required')
                    : null,
              ),
              const SizedBox(height: 14),

              // Country
              Text(
                isAr ? 'البلد / المنطقة' : 'Country / Region',
                style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
              ),
              const SizedBox(height: 6),
              DropdownButtonFormField<String>(
                initialValue: _selectedCountry,
                items: _countries
                    .map(
                      (c) => DropdownMenuItem(
                        value: c.$1,
                        child: Text(isAr ? c.$2 : c.$3),
                      ),
                    )
                    .toList(),
                onChanged: (val) {
                  if (val != null) setState(() => _selectedCountry = val);
                },
              ),
              const SizedBox(height: 16),

              // Save Toggle
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                value: _saveForFuture,
                activeThumbColor: const Color(0xFF10B981),
                onChanged: (v) => setState(() => _saveForFuture = v),
                title: Text(
                  isAr
                      ? 'احفظ البطاقة للحجوزات الجاية'
                      : 'Save card for future bookings',
                  style: const TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 13.5,
                  ),
                ),
              ),
              const SizedBox(height: 8),
              Text(
                isAr
                    ? 'تشير المتابعة إلى موافقتك على بنود الخدمة، ويوضح إشعار الخصوصية طريقة معالجة بياناتك.'
                    : 'By continuing you agree to our Terms of Service and Privacy Notice.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 11.5, color: theme.hintColor),
              ),
              const SizedBox(height: 20),
              ElevatedButton(
                onPressed: _saveCard,
                style: ElevatedButton.styleFrom(
                  minimumSize: const Size(double.infinity, 52),
                ),
                child: Text(
                  isAr ? 'حفظ البطاقة' : 'Save Card',
                  style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 16,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
