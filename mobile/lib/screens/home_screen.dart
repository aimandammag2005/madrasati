import 'package:flutter/material.dart';

import '../api_service.dart';
import '../widgets.dart';
import 'account_view.dart';
import 'attendance_screen.dart';
import 'children_screen.dart';
import 'homework_screen.dart';
import 'login_screen.dart';
import 'notifications_view.dart';
import 'results_screen.dart';
import 'timetable_screen.dart';

class _QuickAction {
  const _QuickAction(this.label, this.icon, this.builder);
  final String label;
  final IconData icon;
  final WidgetBuilder builder;
}

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _tab = 0;
  int _unread = 0;
  Map<String, dynamic>? _user;
  Map<String, dynamic>? _me;

  @override
  void initState() {
    super.initState();
    _user = ApiService.cachedUser;
    _loadMe();
  }

  Future<void> _loadMe() async {
    try {
      final me = await ApiService.get('/api/mobile/me');
      if (!mounted) return;
      setState(() {
        _me = me;
        _unread = (me['unreadNotifications'] as num?)?.toInt() ?? 0;
        final u = me['user'];
        if (u is Map) _user = Map<String, dynamic>.from(u);
      });
    } on ApiException catch (e) {
      if (e.statusCode == 401) _logout();
    } catch (_) {
      // يتم عرض البيانات المخزنة مؤقتاً عند تعذر الاتصال.
    }
  }

  Future<void> _logout() async {
    await ApiService.logout();
    if (!mounted) return;
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute<void>(builder: (_) => const LoginScreen()),
      (route) => false,
    );
  }

  void _openScreen(WidgetBuilder builder) {
    Navigator.of(context).push(MaterialPageRoute<void>(builder: builder));
  }

  String get _role => (_user?['role'] ?? '').toString();

  List<_QuickAction> _actions() {
    switch (_role) {
      case 'STUDENT':
        return [
          _QuickAction('حضوري', Icons.fact_check_rounded, (_) => const AttendanceScreen()),
          _QuickAction('نتائجي', Icons.emoji_events_rounded, (_) => const ResultsScreen()),
          _QuickAction('الواجبات', Icons.menu_book_rounded, (_) => const HomeworkScreen()),
          _QuickAction('الجدول', Icons.calendar_month_rounded, (_) => const TimetableScreen()),
        ];
      case 'PARENT':
        return [
          _QuickAction('أبنائي', Icons.family_restroom_rounded, (_) => const ChildrenScreen()),
          _QuickAction('الحضور', Icons.fact_check_rounded, (_) => const AttendanceScreen()),
          _QuickAction('النتائج', Icons.emoji_events_rounded, (_) => const ResultsScreen()),
          _QuickAction('الواجبات', Icons.menu_book_rounded, (_) => const HomeworkScreen()),
          _QuickAction('الجدول', Icons.calendar_month_rounded, (_) => const TimetableScreen()),
        ];
      case 'TEACHER':
        return [
          _QuickAction('الحضور', Icons.fact_check_rounded, (_) => const AttendanceScreen()),
          _QuickAction('الجدول', Icons.calendar_month_rounded, (_) => const TimetableScreen()),
          _QuickAction('الواجبات', Icons.menu_book_rounded, (_) => const HomeworkScreen()),
        ];
      case 'SCHOOL_ADMIN':
        return [
          _QuickAction('ملخص الحضور', Icons.fact_check_rounded, (_) => const AttendanceScreen()),
        ];
      default:
        return [];
    }
  }

  @override
  Widget build(BuildContext context) {
    final titles = ['مدرستي الذكية', 'الإشعارات', 'حسابي'];
    return Scaffold(
      backgroundColor: kSurface,
      appBar: AppBar(
        backgroundColor: kNavy,
        foregroundColor: Colors.white,
        elevation: 0,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(titles[_tab], style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
            if (_user != null)
              Text(
                (_user!['schoolName'] ?? _user!['roleLabel'] ?? '').toString(),
                style: const TextStyle(fontSize: 11, color: Color(0xFF94A3B8), fontWeight: FontWeight.w600),
              ),
          ],
        ),
        actions: [
          if (_tab != 1)
            IconButton(
              tooltip: 'الإشعارات',
              onPressed: () => setState(() => _tab = 1),
              icon: Badge(
                isLabelVisible: _unread > 0,
                label: Text('$_unread'),
                backgroundColor: const Color(0xFFE11D48),
                child: const Icon(Icons.notifications_rounded),
              ),
            ),
        ],
      ),
      body: IndexedStack(
        index: _tab,
        children: [
          _DashboardTab(
            key: ValueKey('dash-$_role'),
            user: _user,
            actions: _actions(),
            onOpen: _openScreen,
            onSessionExpired: _logout,
          ),
          NotificationsView(
            onUnreadChanged: (n) => setState(() => _unread = n),
            onSessionExpired: _logout,
          ),
          AccountView(
            me: _me,
            user: _user,
            unread: _unread,
            onLogout: _logout,
            onRefresh: _loadMe,
          ),
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        backgroundColor: Colors.white,
        indicatorColor: const Color(0xFFD1FAE5),
        destinations: [
          const NavigationDestination(icon: Icon(Icons.dashboard_rounded), label: 'الرئيسية'),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: _unread > 0,
              label: Text('$_unread'),
              child: const Icon(Icons.notifications_rounded),
            ),
            label: 'الإشعارات',
          ),
          const NavigationDestination(icon: Icon(Icons.person_rounded), label: 'حسابي'),
        ],
      ),
    );
  }
}

class _DashboardTab extends StatefulWidget {
  const _DashboardTab({
    super.key,
    required this.user,
    required this.actions,
    required this.onOpen,
    required this.onSessionExpired,
  });

  final Map<String, dynamic>? user;
  final List<_QuickAction> actions;
  final void Function(WidgetBuilder builder) onOpen;
  final Future<void> Function() onSessionExpired;

  @override
  State<_DashboardTab> createState() => _DashboardTabState();
}

class _DashboardTabState extends State<_DashboardTab> {
  late Future<Map<String, dynamic>> _future;

  @override
  void initState() {
    super.initState();
    _future = ApiService.get('/api/mobile/dashboard');
  }

  Future<void> _reload() async {
    setState(() {
      _future = ApiService.get('/api/mobile/dashboard');
    });
    try {
      await _future;
    } catch (_) {
      // يُعرض الخطأ عبر FutureBuilder.
    }
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      color: kBrand,
      onRefresh: _reload,
      child: FutureBuilder<Map<String, dynamic>>(
        future: _future,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const LoadingView(label: 'جارٍ تحميل لوحة التحكم...');
          }
          if (snapshot.hasError) {
            final err = snapshot.error;
            if (err is ApiException && err.statusCode == 401) {
              WidgetsBinding.instance.addPostFrameCallback((_) => widget.onSessionExpired());
              return const LoadingView(label: 'انتهت الجلسة...');
            }
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: [
                SizedBox(height: MediaQuery.of(context).size.height * 0.25),
                ErrorView(
                  message: err is ApiException ? err.message : 'تعذّر تحميل لوحة التحكم.',
                  onRetry: _reload,
                ),
              ],
            );
          }

          final data = snapshot.data ?? <String, dynamic>{};
          final stats = (data['stats'] as List?) ?? const [];
          final items = (data['items'] as List?) ?? const [];
          final name = (widget.user?['name'] ?? '').toString();
          final roleLabel = (widget.user?['roleLabel'] ?? '').toString();

          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
            children: [
              AppCard(
                padding: const EdgeInsets.all(18),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 26,
                      backgroundColor: const Color(0xFFD1FAE5),
                      child: Text(
                        name.isNotEmpty ? name.characters.first : 'م',
                        style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: Color(0xFF047857)),
                      ),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('أهلاً، $name', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: kNavy)),
                          const SizedBox(height: 4),
                          Wrap(
                            spacing: 6,
                            runSpacing: 6,
                            children: [
                              Pill(text: roleLabel, color: const Color(0xFF047857), background: const Color(0xFFECFDF5)),
                              if ((widget.user?['schoolName'] ?? '') != '')
                                Pill(
                                  text: widget.user!['schoolName'].toString(),
                                  color: const Color(0xFF475569),
                                  background: const Color(0xFFF1F5F9),
                                ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              if (stats.isNotEmpty) ...[
                const SectionTitle(title: 'نظرة سريعة', icon: Icons.insights_rounded),
                GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: stats.length,
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    crossAxisSpacing: 10,
                    mainAxisSpacing: 10,
                    childAspectRatio: 1.45,
                  ),
                  itemBuilder: (context, i) {
                    final s = Map<String, dynamic>.from(stats[i] as Map);
                    return StatTile(
                      label: (s['label'] ?? '').toString(),
                      value: (s['value'] ?? '').toString(),
                      hint: s['hint']?.toString(),
                      tone: s['tone']?.toString(),
                    );
                  },
                ),
                const SizedBox(height: 16),
              ],
              if (widget.actions.isNotEmpty) ...[
                const SectionTitle(title: 'الخدمات السريعة', icon: Icons.grid_view_rounded),
                GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: widget.actions.length,
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    crossAxisSpacing: 10,
                    mainAxisSpacing: 10,
                    childAspectRatio: 2.5,
                  ),
                  itemBuilder: (context, i) {
                    final a = widget.actions[i];
                    return InkWell(
                      borderRadius: BorderRadius.circular(18),
                      onTap: () => widget.onOpen(a.builder),
                      child: AppCard(
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                        child: Row(
                          children: [
                            Container(
                              width: 38,
                              height: 38,
                              decoration: BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(12)),
                              child: Icon(a.icon, color: kBrand, size: 20),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Text(a.label, style: const TextStyle(fontWeight: FontWeight.w900, color: kNavy, fontSize: 13.5)),
                            ),
                            const Icon(Icons.arrow_back_rounded, size: 16, color: Color(0xFF94A3B8)),
                          ],
                        ),
                      ),
                    );
                  },
                ),
                const SizedBox(height: 16),
              ],
              SectionTitle(
                title: (data['itemsTitle'] ?? 'أحدث العناصر').toString(),
                icon: Icons.list_alt_rounded,
              ),
              if (items.isEmpty)
                const AppCard(child: EmptyView(title: 'لا توجد عناصر لعرضها حالياً', icon: Icons.inbox_rounded))
              else
                ...items.map((raw) {
                  final item = Map<String, dynamic>.from(raw as Map);
                  return AppCard(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(14),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          width: 38,
                          height: 38,
                          decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(12)),
                          child: const Icon(Icons.article_rounded, size: 19, color: Color(0xFF64748B)),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                (item['title'] ?? '').toString(),
                                style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5, color: kNavy),
                              ),
                              if ((item['subtitle'] ?? '').toString().isNotEmpty) ...[
                                const SizedBox(height: 3),
                                Text(
                                  item['subtitle'].toString(),
                                  style: const TextStyle(fontSize: 12, color: Color(0xFF64748B), fontWeight: FontWeight.w600),
                                ),
                              ],
                              if ((item['date'] ?? '').toString().isNotEmpty) ...[
                                const SizedBox(height: 4),
                                Text(
                                  item['date'].toString(),
                                  style: const TextStyle(fontSize: 11, color: Color(0xFF94A3B8), fontWeight: FontWeight.w700),
                                ),
                              ],
                            ],
                          ),
                        ),
                        if ((item['badge'] ?? '').toString().isNotEmpty)
                          Padding(
                            padding: const EdgeInsetsDirectional.only(start: 8),
                            child: Pill(text: item['badge'].toString(), color: const Color(0xFF047857)),
                          ),
                      ],
                    ),
                  );
                }),
            ],
          );
        },
      ),
    );
  }
}
