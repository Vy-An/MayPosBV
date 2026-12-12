import { diffDateKeysInDays } from './date.util.js';

export const FOLLOW_UP_WINDOW_DAYS = 2;

export function evaluateFollowUpEligibility(patient, todayDateKey) {
  if (!patient) {
    return {
      status: 'NO_APPOINTMENT',
      canFollowUp: false,
      requiresFreshExam: false,
      diffDays: null,
      windowDays: FOLLOW_UP_WINDOW_DAYS,
      message: 'Không tìm thấy thông tin lịch hẹn.',
    };
  }

  if (patient.caseStatus === 'CLOSED_RECOVERED') {
    const note = patient.closedNote
      ? ` (${patient.closedNote})`
      : '';
    return {
      status: 'CLOSED_RECOVERED',
      canFollowUp: false,
      requiresFreshExam: true,
      diffDays: null,
      windowDays: FOLLOW_UP_WINDOW_DAYS,
      message: `Hồ sơ đợt khám trước đã đóng vì bệnh nhân đã khỏe${note}. Nếu cần khám bệnh mới, cô/chú vui lòng đăng ký khám lại từ đầu.`,
    };
  }

  const appt = patient.followUpAppointment;
  if (!appt || !appt.specialtyCode || !appt.scheduledDate) {
    return {
      status: 'NO_APPOINTMENT',
      canFollowUp: false,
      requiresFreshExam: false,
      diffDays: null,
      windowDays: FOLLOW_UP_WINDOW_DAYS,
      message: 'Hiện chưa có lịch hẹn tái khám. Cô/chú có thể chọn chuyên khoa để khám mới.',
    };
  }

  const diffDays = diffDateKeysInDays(appt.scheduledDate, todayDateKey);
  if (diffDays === null) {
    return {
      status: 'NO_APPOINTMENT',
      canFollowUp: false,
      requiresFreshExam: false,
      diffDays: null,
      windowDays: FOLLOW_UP_WINDOW_DAYS,
      message: 'Ngày hẹn tái khám chưa hợp lệ. Vui lòng chọn chuyên khoa khám mới.',
    };
  }

  if (diffDays > FOLLOW_UP_WINDOW_DAYS) {
    return {
      status: 'OVERDUE_RESTART',
      canFollowUp: false,
      requiresFreshExam: true,
      diffDays,
      windowDays: FOLLOW_UP_WINDOW_DAYS,
      message: `Đã trễ hẹn tái khám ${diffDays} ngày (quá ${FOLLOW_UP_WINDOW_DAYS} ngày cho phép so với ngày hẹn ${appt.scheduledDate}). Cô/chú cần khám lại từ đầu.`,
    };
  }

  if (diffDays < -FOLLOW_UP_WINDOW_DAYS) {
    return {
      status: 'TOO_EARLY',
      canFollowUp: false,
      requiresFreshExam: false,
      diffDays,
      windowDays: FOLLOW_UP_WINDOW_DAYS,
      message: `Chưa đến hẹn tái khám (còn ${Math.abs(diffDays)} ngày nữa, chỉ nhận tái khám trong khoảng ±${FOLLOW_UP_WINDOW_DAYS} ngày quanh ngày hẹn). Nếu cần khám hôm nay, vui lòng chọn Khám mới.`,
    };
  }

  let message = 'Đúng ngày hẹn tái khám hôm nay — Cô/chú có thể lấy số tái khám ngay.';
  if (diffDays > 0) {
    message = `Đủ điều kiện tái khám (trễ ${diffDays} ngày, nằm trong khoảng 1–2 ngày cho phép).`;
  } else if (diffDays < 0) {
    message = `Đủ điều kiện tái khám (sớm ${Math.abs(diffDays)} ngày, nằm trong khoảng 1–2 ngày cho phép).`;
  }

  return {
    status: 'ELIGIBLE',
    canFollowUp: true,
    requiresFreshExam: false,
    diffDays,
    windowDays: FOLLOW_UP_WINDOW_DAYS,
    message,
  };
}
