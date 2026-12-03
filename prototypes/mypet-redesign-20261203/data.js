// PROTOTYPE, throwaway. Shared mock data for all variants (synthetic, not real history).
// Each variant page reads window.MYPET and re-renders when window.MYPET_SET(state) is called
// (the switcher shell calls it through iframe.contentWindow on state change, or via ?state= on load).
(function () {
  const base = {
    pet: { name: 'Mun', kind: 'Mèo', mealsPerDay: 2 },
    now: '2026-12-03T14:32:00+07:00',
    nextMeal: { label: 'Bữa chiều', time: '18:00', inText: 'còn 3 giờ 28 phút' },
    answer: 'Mun đã ăn bữa sáng',            // owner's main question
    answerSub: 'Lúc 07:00, theo lịch. Bữa tới lúc 18:00.',
    link: { status: 'online', ageText: 'cập nhật 2 giây trước' }, // online | stale | offline
    level: { pct: 72, fresh: true, low: false, ageText: 'Mới' },
    gram: null,                               // null = "Chưa cân" (no scale yet)
    deviceState: 'IDLE',                      // IDLE | FEEDING | FAULT
    command: null,                            // null | {step:'sending'|'accepted'|'completed'|'unknown', id}
    canFeed: true, blockReason: '',
    todayMeals: 1,
    levelHistory: [94, 91, 88, 86, 83, 80, 78, 76, 75, 74, 72], // last 7 days, synthetic
    days: [ // newest first; meals: kind schedule|extra, status done|missed|unknown|due
      { label: 'Hôm nay', date: '03/12', meals: [{ t: '07:00', kind: 'schedule', status: 'done' }, { t: '18:00', kind: 'schedule', status: 'due' }] },
      { label: 'Hôm qua', date: '02/12', meals: [{ t: '07:00', kind: 'schedule', status: 'done' }, { t: '12:40', kind: 'extra', status: 'done' }, { t: '18:00', kind: 'schedule', status: 'done' }] },
      { label: 'T3', date: '01/12', meals: [{ t: '07:00', kind: 'schedule', status: 'done' }, { t: '18:00', kind: 'schedule', status: 'unknown' }] },
      { label: 'T2', date: '30/11', meals: [{ t: '07:00', kind: 'schedule', status: 'missed' }, { t: '18:00', kind: 'schedule', status: 'done' }] },
      { label: 'CN', date: '29/11', meals: [{ t: '07:00', kind: 'schedule', status: 'done' }, { t: '18:00', kind: 'schedule', status: 'done' }] },
      { label: 'T7', date: '28/11', meals: [{ t: '07:00', kind: 'schedule', status: 'done' }, { t: '18:00', kind: 'schedule', status: 'done' }] },
      { label: 'T6', date: '27/11', meals: [{ t: '07:00', kind: 'schedule', status: 'done' }, { t: '18:00', kind: 'schedule', status: 'done' }] }
    ],
    dev: { state: 'IDLE', seq: 145, uptime: '540 s', guard: 'Sẵn sàng cho ăn', unresolved: [] },
    toast: null // {kind:'low'|'fault'|'recover'|'done'|'unknown', title, text}
  };

  // Named states the switcher can apply on top of base.
  const states = {
    online: {},
    feeding: { deviceState: 'FEEDING', command: { step: 'accepted', id: 'mx7o5rof0wlkd9' }, canFeed: false,
      blockReason: 'Đang cho ăn, chờ máy báo xong.', dev: { ...base.dev, state: 'FEEDING', guard: 'Đang xử lý một lệnh' } },
    done: { command: { step: 'completed', id: 'mx7o5rof0wlkd9' }, todayMeals: 2, answer: 'Mun vừa được cho ăn thêm',
      answerSub: 'Lúc 14:32, bạn bấm cho ăn. Bữa tới lúc 18:00.', level: { pct: 68, fresh: true, low: false, ageText: 'Mới' },
      toast: { kind: 'done', title: 'Đã cho ăn', text: 'Máy đã đóng cổng lúc 14:32.' } },
    unknown: { command: { step: 'unknown', id: 'mx6cad5z1woay8' }, canFeed: false,
      blockReason: 'Chưa rõ kết quả lần trước. Kiểm tra chén của Mun rồi xác nhận trong bảng dev.',
      toast: { kind: 'unknown', title: 'Chưa rõ kết quả', text: 'Máy không trả lời sau khi nhận lệnh. Kiểm tra chén của Mun.' },
      dev: { ...base.dev, guard: 'Chưa rõ kết quả lệnh trước', unresolved: ['mx6cad5z1woay8 (timeout)'] } },
    low: { level: { pct: 14, fresh: true, low: true, ageText: 'Mới' },
      toast: { kind: 'low', title: 'Sắp hết hạt', text: 'Còn khoảng 14%. Nhớ đổ thêm cho Mun.' } },
    stale: { link: { status: 'stale', ageText: '1 phút trước' }, level: { pct: 72, fresh: false, low: false, ageText: 'Cũ' },
      canFeed: false, blockReason: 'Dữ liệu mức hạt chưa cập nhật. Chờ máy gửi lại.' },
    offline: { link: { status: 'offline', ageText: 'lần cuối 14:30' }, level: { pct: 72, fresh: false, low: false, ageText: 'lúc 14:30' },
      canFeed: false, blockReason: 'Máy đang mất kết nối. Kiểm tra nguồn và Wi-Fi.' },
    fault: { deviceState: 'FAULT', canFeed: false, blockReason: 'Cảm biến báo lỗi. Kiểm tra thiết bị trước khi cho ăn.',
      level: { pct: null, fresh: false, low: false, ageText: 'Lỗi' },
      toast: { kind: 'fault', title: 'Máy chưa đo được mức hạt', text: 'Kiểm tra cảm biến.' } },
    empty: { levelHistory: [72], days: [{ label: 'Hôm nay', date: '03/12', meals: [{ t: '07:00', kind: 'schedule', status: 'due' }, { t: '18:00', kind: 'schedule', status: 'due' }] }],
      todayMeals: 0, answer: 'Chưa có bữa nào hôm nay', answerSub: 'Bữa tới lúc 18:00.' }
  };

  function build(name) {
    const s = states[name] || {};
    return Object.assign(JSON.parse(JSON.stringify(base)), JSON.parse(JSON.stringify(s)), { stateName: states[name] ? name : 'online' });
  }
  const q = new URLSearchParams(location.search);
  window.MYPET_STATES = Object.keys(states);
  window.MYPET = build(q.get('state') || 'online');
  window.MYPET_SET = function (name) {
    window.MYPET = build(name);
    window.dispatchEvent(new CustomEvent('mypet:update', { detail: window.MYPET }));
  };
})();
