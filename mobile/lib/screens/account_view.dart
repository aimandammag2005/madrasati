import 'package:flutter/material.dart';

import '../api_service.dart';
import '../widgets.dart';

class AccountView extends StatelessWidget {
  const AccountView({
    super.key,
    required this.me,
    required this.user,
    required this.unread,
    required this.onLogout,
    required this.onRefresh,
  });

  final Map<String, dynamic>? me;
  final Map<String, dynamic>? user;
  final int unread;
  final Future<void> Function() onLogout;
  final Future<void> Function() onRefresh;

  Future<void> _confirmLogout(BuildContext context) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('تسجيل الخروج', style: TextStyle(fontWeight: FontWeight.w900)),
        content: const Text('هل تريد تسجيل الخروج من التطبيق؟'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('إلغاء')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: const Color(0xFFE11D48)),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('تسجيل الخروج'),
          ),
        ],
      ),
    );
    if (ok == true) await onLogout();
  }

  @override
  Widget build(BuildContext context) {
    final u = user ?? const <String, dynamic>{};
    final profile = (me?['profile'] as Map?) ?? const <String, dynamic>{};
    final role = (u['role'] ?? '').toString();
    final name = (u['name'] ?? '').toString();
    final school = (u['schoolName'] ?? '').toString();

    final rows = <MapEntry<String, String>>[
      MapEntry('البريد الإلكتروني', (u['email'] ?? '—').toString()),
      MapEntry('رقم الجوال', (u['phone'] ?? '—').toString()),
      MapEntry(role == 'PLATFORM_ADMIN' ? 'الجهة' : 'المدرسة', role == 'PLATFORM_ADMIN' ? 'إدارة منصة مدرستي الذكية' : (school.isEmpty ? '—' : school)),
      if (role == 'PLATFORM_ADMIN') MapEntry('الباقة', (u['schoolPlan'] ?? '—').toString()),
      if (role == 'TEACHER' && profile['teacherSubject'] != null) MapEntry('المادة', profile['teacherSubject'].toString()),
      if (role == 'STUDENT') MapEntry('الفصل الدراسي', (profile['studentClass'] ?? 'غير مسند').toString()),
      if (role == 'STUDENT') MapEntry('رقم الطالب', (profile['studentNo'] ?? '—').toString()),
      if (role == 'PARENT') MapEntry('عدد الأبناء', (profile['childrenCount'] ?? 0).toString()),
      MapEntry('الإشعارات غير المقروءة', unread.toString()),
    ];

    return RefreshIndicator(
      color: kBrand,
      onRefresh: onRefresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
        children: [
          AppCard(
            padding: const EdgeInsets.all(18),
            child: Column(
              children: [
                CircleAvatar(
                  radius: 34,
                  backgroundColor: const Color(0xFFD1FAE5),
                  child: Text(
                    name.isNotEmpty ? name.substring(0, 1) : 'م',
                    style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w900, color: Color(0xFF047857)),
                  ),
                ),
                const SizedBox(height: 12),
                Text(name.isEmpty ? 'المستخدم' : name, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: kNavy)),
                const SizedBox(height: 6),
                Pill(text: (u['roleLabel'] ?? role).toString(), color: const Color(0xFF047857), background: const Color(0xFFECFDF5)),
              ],
            ),
          ),
          const SizedBox(height: 16),
          const SectionTitle(title: 'بيانات الحساب', icon: Icons.badge_rounded),
          AppCard(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            child: Column(
              children: rows
                  .map(
                    (r) => Padding(
                      padding: const EdgeInsets.symmetric(vertical: 11),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            flex: 2,
                            child: Text(r.key, style: const TextStyle(fontSize: 12.5, color: Color(0xFF64748B), fontWeight: FontWeight.w700)),
                          ),
                          Expanded(
                            flex: 3,
                            child: Text(
                              r.value,
                              textAlign: TextAlign.left,
                              style: const TextStyle(fontSize: 12.5, color: kNavy, fontWeight: FontWeight.w800),
                            ),
                          ),
                        ],
                      ),
                    ),
                  )
                  .toList(),
            ),
          ),
          const SizedBox(height: 16),
          AppCard(
            child: Row(
              children: [
                const Icon(Icons.info_outline_rounded, color: kBrand),
                const SizedBox(width: 10),
                const Expanded(
                  child: Text(
                    'تطبيق مدرستي الذكية | Madrasati\nالإصدار 1.0.0 — بياناتك محمية ومعزولة لكل مدرسة.',
                    style: TextStyle(fontSize: 12, color: Color(0xFF64748B), fontWeight: FontWeight.w600, height: 1.6),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          SizedBox(
            height: 50,
            child: OutlinedButton.icon(
              onPressed: () => _confirmLogout(context),
              style: OutlinedButton.styleFrom(
                foregroundColor: const Color(0xFFE11D48),
                side: const BorderSide(color: Color(0xFFFECDD3)),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              ),
              icon: const Icon(Icons.logout_rounded),
              label: const Text('تسجيل الخروج', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 14)),
            ),
          ),
          const SizedBox(height: 10),
          Center(
            child: Text(
              'عنوان الخادم: ${ApiService.baseUrl}',
              textDirection: TextDirection.ltr,
              style: const TextStyle(fontSize: 10.5, color: Color(0xFF94A3B8)),
            ),
          ),
        ],
      ),
    );
  }
}
