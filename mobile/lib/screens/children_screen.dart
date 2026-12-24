import 'package:flutter/material.dart';

import '../api_service.dart';
import '../widgets.dart';

class ChildrenScreen extends StatefulWidget {
  const ChildrenScreen({super.key});

  @override
  State<ChildrenScreen> createState() => _ChildrenScreenState();
}

class _ChildrenScreenState extends State<ChildrenScreen> {
  late Future<Map<String, dynamic>> _future;

  @override
  void initState() {
    super.initState();
    _future = ApiService.get('/api/mobile/children');
  }

  Future<void> _reload() async {
    setState(() => _future = ApiService.get('/api/mobile/children'));
    try {
      await _future;
    } catch (_) {}
  }

  Color _rateColor(int rate) {
    if (rate >= 90) return const Color(0xFF059669);
    if (rate >= 75) return const Color(0xFFD97706);
    return const Color(0xFFE11D48);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: kSurface,
      appBar: AppBar(
        backgroundColor: kNavy,
        foregroundColor: Colors.white,
        title: const Text('أبنائي', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
      ),
      body: RefreshIndicator(
        color: kBrand,
        onRefresh: _reload,
        child: FutureBuilder<Map<String, dynamic>>(
          future: _future,
          builder: (context, snapshot) {
            if (snapshot.connectionState == ConnectionState.waiting) {
              return const LoadingView(label: 'جارٍ تحميل بيانات الأبناء...');
            }
            if (snapshot.hasError) {
              final err = snapshot.error;
              return ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                children: [
                  SizedBox(height: MediaQuery.of(context).size.height * 0.25),
                  ErrorView(message: err is ApiException ? err.message : 'تعذّر تحميل البيانات.', onRetry: _reload),
                ],
              );
            }
            final children = ((snapshot.data?['children'] as List?) ?? const [])
                .map((e) => Map<String, dynamic>.from(e as Map))
                .toList();
            if (children.isEmpty) {
              return ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                children: const [
                  SizedBox(height: 120),
                  EmptyView(title: 'لا يوجد أبناء مرتبطون بحسابك', subtitle: 'تواصل مع إدارة المدرسة لربط حسابك بالأبناء.', icon: Icons.family_restroom_rounded),
                ],
              );
            }
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.all(16),
              children: children.map((c) {
                final rate = (c['attendanceRate'] as num?)?.toInt() ?? 0;
                final avg = (c['averagePercent'] as num?)?.toInt();
                final remaining = (c['remainingFees'] as num?) ?? 0;
                final name = (c['name'] ?? '').toString();
                return AppCard(
                  margin: const EdgeInsets.only(bottom: 14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          CircleAvatar(
                            radius: 24,
                            backgroundColor: const Color(0xFFD1FAE5),
                            child: Text(
                              name.isNotEmpty ? name.substring(0, 1) : 'ط',
                              style: const TextStyle(fontWeight: FontWeight.w900, color: Color(0xFF047857), fontSize: 18),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(name, style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: kNavy)),
                                const SizedBox(height: 3),
                                Text(
                                  '${c['classRoom'] ?? 'غير مسند لصف'} · رقم ${c['studentNo'] ?? ''}',
                                  style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w700),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      Row(
                        children: [
                          const SizedBox(
                            width: 90,
                            child: Text('نسبة الحضور', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF64748B))),
                          ),
                          Expanded(
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(999),
                              child: LinearProgressIndicator(
                                value: rate / 100,
                                minHeight: 8,
                                backgroundColor: const Color(0xFFE2E8F0),
                                color: _rateColor(rate),
                              ),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Text('$rate%', style: TextStyle(fontWeight: FontWeight.w900, color: _rateColor(rate), fontSize: 12.5)),
                        ],
                      ),
                      const SizedBox(height: 14),
                      Row(
                        children: [
                          Expanded(
                            child: _MiniStat(label: 'أيام الحضور', value: '${c['presentDays'] ?? 0}', color: const Color(0xFF059669)),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: _MiniStat(label: 'أيام الغياب', value: '${c['absentDays'] ?? 0}', color: const Color(0xFFE11D48)),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: _MiniStat(label: 'المتوسط العام', value: avg != null ? '$avg%' : '—', color: const Color(0xFF7C3AED)),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(color: remaining > 0 ? const Color(0xFFFFFBEB) : const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(12)),
                        child: Row(
                          children: [
                            Icon(
                              remaining > 0 ? Icons.receipt_long_rounded : Icons.verified_rounded,
                              size: 18,
                              color: remaining > 0 ? const Color(0xFFD97706) : const Color(0xFF059669),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                remaining > 0 ? 'مستحقات متبقية: ${formatMoney(remaining)}' : 'جميع الرسوم الدراسية مسددة',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w800,
                                  color: remaining > 0 ? const Color(0xFF92400E) : const Color(0xFF047857),
                                ),
                              ),
                            ),
                            Text(
                              '${c['publishedGrades'] ?? 0} نتيجة',
                              style: const TextStyle(fontSize: 11, color: Color(0xFF64748B), fontWeight: FontWeight.w700),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                );
              }).toList(),
            );
          },
        ),
      ),
    );
  }
}

class _MiniStat extends StatelessWidget {
  const _MiniStat({required this.label, required this.value, required this.color});

  final String label;
  final String value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 8),
      decoration: BoxDecoration(color: const Color(0xFFF8FAFC), borderRadius: BorderRadius.circular(12), border: Border.all(color: const Color(0xFFE2E8F0))),
      child: Column(
        children: [
          Text(value, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: color)),
          const SizedBox(height: 2),
          Text(label, textAlign: TextAlign.center, style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: Color(0xFF64748B))),
        ],
      ),
    );
  }
}
