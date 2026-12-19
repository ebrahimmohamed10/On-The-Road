import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../core/constants/app_strings.dart';

enum _SupportView { hub, openReport, submitted, tracking }

class HelpSupportScreen extends StatefulWidget {
  const HelpSupportScreen({super.key});

  @override
  State<HelpSupportScreen> createState() => _HelpSupportScreenState();
}

class _HelpSupportScreenState extends State<HelpSupportScreen> {
  _SupportView _view = _SupportView.hub;
  final TextEditingController _searchController = TextEditingController();
  final TextEditingController _detailsController = TextEditingController();
  String _searchQuery = '';
  int _selectedIssueType = 0;
  String _reportId = '1042';

  static const _issueTypesAr = [
    'مشكلة في الدفع',
    'تأخير',
    'سلوك السائق',
    'السلامة والأمان',
    'أخرى',
  ];
  static const _issueTypesEn = [
    'Payment issue',
    'Delay',
    'Driver behavior',
    'Safety & security',
    'Other',
  ];

  static const _faqs = [
    (
      'كيف يمكنني إلغاء حجزي؟',
      'How can I cancel my booking?',
      'يمكنك إلغاء الحجز من صفحة "رحلاتي" ثم اختيار تفاصيل الحجز والضغط على "إلغاء الحجز".',
      'You can cancel from "My Trips", open booking details, and tap "Cancel booking".',
    ),
    (
      'متى يتم تحويل المبلغ المسترد؟',
      'When will my refund be processed?',
      'يتم رد المبلغ إلى وسيلة الدفع خلال 3 إلى 5 أيام عمل.',
      'Refunds are returned to your payment method within 3 to 5 business days.',
    ),
    (
      'تأخر السائق أو لم يحضر، ماذا أفعل؟',
      'The driver is late or did not show up, what should I do?',
      'يمكنك التواصل مع السائق عبر الدردشة أو فتح بلاغ رسمي لمراجعة الرحلة.',
      'You can message the driver via chat or open an official report for review.',
    ),
  ];

  @override
  void dispose() {
    _searchController.dispose();
    _detailsController.dispose();
    super.dispose();
  }

  void _submitReport() {
    final now = DateTime.now();
    setState(() {
      _reportId = '${1000 + (now.minute * 31 + now.second) % 8999}';
      _view = _SupportView.submitted;
    });
  }

  @override
  Widget build(BuildContext context) {
    switch (_view) {
      case _SupportView.hub:
        return _buildHub(context);
      case _SupportView.openReport:
        return _buildOpenReport(context);
      case _SupportView.submitted:
        return _buildSubmitted(context);
      case _SupportView.tracking:
        return _buildTracking(context);
    }
  }

  Widget _buildHub(BuildContext context) {
    final theme = Theme.of(context);
    final isAr = AppStrings.isArabic(context);
    final filteredFaqs = _faqs.where((faq) {
      if (_searchQuery.isEmpty) return true;
      final q = isAr ? faq.$1 : faq.$2;
      return q.toLowerCase().contains(_searchQuery);
    }).toList();

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: Icon(AppStrings.backIcon(context), size: 20),
          onPressed: () => context.pop(),
        ),
        title: Text(
          AppStrings.tr(context, ar: 'المساعدة والدعم', en: 'Help & Support'),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
        children: [
          TextField(
            controller: _searchController,
            onChanged: (v) => setState(() => _searchQuery = v.trim().toLowerCase()),
            decoration: InputDecoration(
              hintText: AppStrings.tr(
                context,
                ar: 'ابحث في الأسئلة الشائعة أو المساعدة...',
                en: 'Search FAQs or help topics...',
              ),
              prefixIcon: const Icon(Icons.search_rounded, size: 20),
              filled: true,
              fillColor: theme.colorScheme.surface,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: BorderSide(
                  color: theme.dividerColor.withValues(alpha: 0.16),
                ),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: BorderSide(
                  color: theme.dividerColor.withValues(alpha: 0.16),
                ),
              ),
            ),
          ),
          const SizedBox(height: 16),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.55,
            children: [
              _categoryCard(
                context,
                Icons.event_note_rounded,
                AppStrings.tr(
                  context,
                  ar: 'الحجز والإلغاء',
                  en: 'Booking & Cancel',
                ),
              ),
              _categoryCard(
                context,
                Icons.account_balance_wallet_outlined,
                AppStrings.tr(
                  context,
                  ar: 'الدفع والاسترداد',
                  en: 'Payment & Refund',
                ),
              ),
              _categoryCard(
                context,
                Icons.verified_user_outlined,
                AppStrings.tr(
                  context,
                  ar: 'الرحلة والأمان',
                  en: 'Trip & Safety',
                ),
                onTap: () => context.push('/support/sos'),
              ),
              _categoryCard(
                context,
                Icons.person_outline_rounded,
                AppStrings.tr(context, ar: 'الحساب', en: 'Account'),
              ),
            ],
          ),
          const SizedBox(height: 20),
          Text(
            AppStrings.tr(context, ar: 'أسئلة شائعة', en: 'Common questions'),
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 8),
          ...filteredFaqs.map((faq) {
            return Container(
              margin: const EdgeInsets.only(bottom: 8),
              decoration: BoxDecoration(
                color: theme.colorScheme.surface,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: theme.dividerColor.withValues(alpha: 0.14),
                ),
              ),
              child: ExpansionTile(
                shape: const Border(),
                title: Text(
                  isAr ? faq.$1 : faq.$2,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
                children: [
                  Text(
                    isAr ? faq.$3 : faq.$4,
                    style: TextStyle(color: theme.hintColor, fontSize: 12),
                  ),
                ],
              ),
            );
          }),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: () => setState(() => _view = _SupportView.openReport),
            style: OutlinedButton.styleFrom(
              foregroundColor: const Color(0xFFDC2626),
              side: const BorderSide(color: Color(0xFFFECACA)),
              padding: const EdgeInsets.symmetric(vertical: 14),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
            icon: const Icon(Icons.flag_outlined, size: 18),
            label: Text(
              AppStrings.tr(
                context,
                ar: 'فتح بلاغ عن مشكلة',
                en: 'Open an issue report',
              ),
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
          const SizedBox(height: 12),
          ElevatedButton(
            onPressed: () => context.push('/chat'),
            child: Text(
              AppStrings.tr(
                context,
                ar: 'تواصل مع الدعم',
                en: 'Contact support',
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildOpenReport(BuildContext context) {
    final theme = Theme.of(context);
    final isAr = AppStrings.isArabic(context);
    final labels = isAr ? _issueTypesAr : _issueTypesEn;

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: Icon(AppStrings.backIcon(context), size: 20),
          onPressed: () => setState(() => _view = _SupportView.hub),
        ),
        title: Text(
          AppStrings.tr(context, ar: 'فتح بلاغ رسمي', en: 'Open Official Report'),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            AppStrings.tr(context, ar: 'نوع المشكلة', en: 'Issue type'),
            style: theme.textTheme.titleSmall?.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: List.generate(labels.length, (i) {
              final selected = _selectedIssueType == i;
              return ChoiceChip(
                label: Text(labels[i]),
                selected: selected,
                selectedColor: const Color(0xFF0F172A),
                labelStyle: TextStyle(
                  color: selected ? Colors.white : theme.colorScheme.onSurface,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
                onSelected: (_) => setState(() => _selectedIssueType = i),
              );
            }),
          ),
          const SizedBox(height: 20),
          Text(
            AppStrings.tr(context, ar: 'تفاصيل المشكلة', en: 'Issue details'),
            style: theme.textTheme.titleSmall?.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 8),
          TextField(
            controller: _detailsController,
            maxLines: 5,
            maxLength: 500,
            decoration: InputDecoration(
              hintText: AppStrings.tr(
                context,
                ar: 'اشرح تفاصيل المشكلة بوضوح لمساعدتك بشكل أسرع...',
                en: 'Describe the issue clearly so we can help faster...',
              ),
              filled: true,
              fillColor: theme.colorScheme.surface,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: BorderSide(
                  color: theme.dividerColor.withValues(alpha: 0.2),
                ),
              ),
            ),
          ),
          const SizedBox(height: 24),
          ElevatedButton(
            onPressed: _submitReport,
            child: Text(
              AppStrings.tr(context, ar: 'إرسال البلاغ', en: 'Submit report'),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSubmitted(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            children: [
              const Spacer(),
              Container(
                width: 72,
                height: 72,
                decoration: const BoxDecoration(
                  color: Color(0xFF0F172A),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.check_rounded,
                  color: Color(0xFFF59E0B),
                  size: 38,
                ),
              ),
              const SizedBox(height: 18),
              Text(
                AppStrings.tr(context, ar: 'وصلنا بلاغك', en: 'Report received'),
                style: theme.textTheme.headlineSmall?.copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                AppStrings.tr(
                  context,
                  ar: 'هنراجع الرحلة ونرد عليك.',
                  en: 'We will review your trip and get back to you.',
                ),
                style: TextStyle(color: theme.hintColor, fontSize: 13),
              ),
              const SizedBox(height: 24),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: theme.colorScheme.surface,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: theme.dividerColor.withValues(alpha: 0.14),
                  ),
                ),
                child: Column(
                  children: [
                    _summaryRow(
                      context,
                      AppStrings.tr(context, ar: 'رقم البلاغ', en: 'Report ID'),
                      _reportId,
                    ),
                    const Divider(height: 20),
                    _summaryRow(
                      context,
                      AppStrings.tr(context, ar: 'الحالة', en: 'Status'),
                      AppStrings.tr(
                        context,
                        ar: 'تحت المراجعة',
                        en: 'Under review',
                      ),
                    ),
                    const Divider(height: 20),
                    _summaryRow(
                      context,
                      AppStrings.tr(
                        context,
                        ar: 'الرد المتوقع',
                        en: 'Expected reply',
                      ),
                      AppStrings.tr(
                        context,
                        ar: 'خلال 24 ساعة',
                        en: 'Within 24 hours',
                      ),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () => setState(() => _view = _SupportView.tracking),
                  child: Text(
                    AppStrings.tr(
                      context,
                      ar: 'متابعة حالة البلاغ',
                      en: 'Track report status',
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: () => setState(() => _view = _SupportView.hub),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  child: Text(
                    AppStrings.tr(
                      context,
                      ar: 'الرجوع للمساعدة',
                      en: 'Back to help',
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildTracking(BuildContext context) {
    final theme = Theme.of(context);
    final isAr = AppStrings.isArabic(context);
    final issueLabel = isAr
        ? _issueTypesAr[_selectedIssueType]
        : _issueTypesEn[_selectedIssueType];

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: Icon(AppStrings.backIcon(context), size: 20),
          onPressed: () => setState(() => _view = _SupportView.hub),
        ),
        title: Text(
          AppStrings.tr(
            context,
            ar: 'بلاغ رقم $_reportId',
            en: 'Report #$_reportId',
          ),
        ),
      ),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: theme.colorScheme.surface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: theme.dividerColor.withValues(alpha: 0.14),
                ),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      issueLabel,
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                      ),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFF0F172A),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      AppStrings.tr(
                        context,
                        ar: 'تحت المراجعة',
                        en: 'Under review',
                      ),
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: theme.colorScheme.surface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: theme.dividerColor.withValues(alpha: 0.14),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    AppStrings.tr(
                      context,
                      ar: 'حالة البلاغ',
                      en: 'Report status',
                    ),
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 14,
                    ),
                  ),
                  const SizedBox(height: 14),
                  _stepRow(
                    context,
                    AppStrings.tr(
                      context,
                      ar: 'تم استلام البلاغ',
                      en: 'Report received',
                    ),
                    done: true,
                  ),
                  _stepRow(
                    context,
                    AppStrings.tr(
                      context,
                      ar: 'تحت المراجعة',
                      en: 'Under review',
                    ),
                    active: true,
                  ),
                  _stepRow(
                    context,
                    AppStrings.tr(
                      context,
                      ar: 'الرد والإغلاق',
                      en: 'Reply & close',
                    ),
                  ),
                ],
              ),
            ),
            const Spacer(),
            ElevatedButton(
              onPressed: () => setState(() => _view = _SupportView.openReport),
              child: Text(
                AppStrings.tr(
                  context,
                  ar: '+ إضافة تفاصيل أو مرفقات',
                  en: '+ Add details or attachments',
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _categoryCard(
    BuildContext context,
    IconData icon,
    String title, {
    VoidCallback? onTap,
  }) {
    final theme = Theme.of(context);
    return InkWell(
      onTap: onTap ?? () => setState(() => _view = _SupportView.openReport),
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: theme.colorScheme.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: theme.dividerColor.withValues(alpha: 0.14)),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: const BoxDecoration(
                color: Color(0xFF0F172A),
                shape: BoxShape.circle,
              ),
              child: Icon(icon, color: Colors.white, size: 18),
            ),
            const SizedBox(height: 8),
            Text(
              title,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _summaryRow(BuildContext context, String label, String value) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          label,
          style: TextStyle(color: Theme.of(context).hintColor, fontSize: 13),
        ),
        Text(
          value,
          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13),
        ),
      ],
    );
  }

  Widget _stepRow(
    BuildContext context,
    String title, {
    bool done = false,
    bool active = false,
  }) {
    final color = done
        ? const Color(0xFF0F172A)
        : active
            ? const Color(0xFFF59E0B)
            : Colors.grey.shade400;
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Row(
        children: [
          Container(
            width: 22,
            height: 22,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: done || active ? color : Colors.transparent,
              border: Border.all(color: color, width: 2),
            ),
            child: done
                ? const Icon(Icons.check, color: Colors.white, size: 13)
                : active
                    ? const Icon(Icons.circle, color: Colors.white, size: 7)
                    : null,
          ),
          const SizedBox(width: 10),
          Text(
            title,
            style: TextStyle(
              fontWeight: done || active ? FontWeight.w700 : FontWeight.w500,
              fontSize: 13,
            ),
          ),
        ],
      ),
    );
  }
}
