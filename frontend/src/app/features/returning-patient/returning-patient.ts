import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { PatientLookupResult, Ticket } from '../../core/models/kiosk.models';
import { AccessibilityService } from '../../core/services/accessibility.service';
import { ApiService } from '../../core/services/api.service';
import { KioskStateService } from '../../core/services/kiosk-state.service';
import { PosShellComponent } from '../../shared/components/pos-shell/pos-shell';
import { VirtualNumpadComponent } from '../../shared/components/virtual-numpad/virtual-numpad';

@Component({
  selector: 'app-returning-patient',
  standalone: true,
  imports: [FormsModule, PosShellComponent, VirtualNumpadComponent],
  templateUrl: './returning-patient.html',
  styleUrl: './returning-patient.scss',
})
export class ReturningPatientComponent {
  private readonly api = inject(ApiService);
  private readonly state = inject(KioskStateService);
  private readonly router = inject(Router);
  private readonly a11y = inject(AccessibilityService);

  protected readonly searchQuery = signal<string>('');
  protected readonly isSearching = signal<boolean>(false);
  protected readonly errorMessage = signal<string>('');
  protected readonly lookupResult = signal<PatientLookupResult | null>(null);

  protected readonly demoSamples = [
    { label: 'Trần Văn Tý — Đúng hẹn (CR2510012280)', value: 'CR2510012280' },
    { label: 'Nguyễn Thị Lan — Trễ 7 ngày (0912345678)', value: '0912345678' },
    { label: 'Bé Khang — Đã khỏe/Đóng hồ sơ (CR2601008899)', value: 'CR2601008899' },
    { label: 'Phiếu cũ (26102701443)', value: '26102701443' },
  ];

  protected readonly patientAge = computed(() => {
    const p = this.lookupResult()?.patient;
    if (!p) return null;
    return new Date().getFullYear() - p.birthYear;
  });

  protected readonly canFollowUp = computed(
    () => Boolean(this.lookupResult()?.followUpEvaluation?.canFollowUp)
  );

  protected readonly followUpStatus = computed(
    () => this.lookupResult()?.followUpEvaluation?.status || 'NO_APPOINTMENT'
  );

  protected readonly suggestedSpecialtyCode = computed(() => {
    const res = this.lookupResult();
    if (!res || !res.followUpEvaluation?.canFollowUp) return null;
    return res.followUpAppointment?.specialtyCode || null;
  });

  protected readonly suggestedSpecialtyName = computed(() => {
    const res = this.lookupResult();
    if (!res) return '';
    return res.followUpAppointment?.specialtyName || 'Chuyên khoa hẹn tái khám';
  });

  protected onNumpadKey(chunk: string): void {
    this.searchQuery.update((prev) => `${prev}${chunk}`);
    this.errorMessage.set('');
  }

  protected onNumpadBackspace(): void {
    this.searchQuery.update((prev) => prev.slice(0, -1));
  }

  protected onNumpadClear(): void {
    this.searchQuery.set('');
    this.errorMessage.set('');
  }

  protected useSample(code: string): void {
    this.searchQuery.set(code);
    this.search();
  }

  protected search(): void {
    const q = this.searchQuery().trim();
    this.errorMessage.set('');

    if (!q) {
      const msg = 'Cô/chú vui lòng nhập Mã bệnh nhân, Số điện thoại hoặc Mã phiếu cũ.';
      this.errorMessage.set(msg);
      this.a11y.speak(msg);
      return;
    }

    if (this.isSearching()) return;
    this.isSearching.set(true);

    this.api.lookupPatient(q).subscribe({
      next: (res) => {
        this.isSearching.set(false);
        this.lookupResult.set(res.data);
        const p = res.data.patient;
        const evalInfo = res.data.followUpEvaluation;
        this.a11y.speak(
          `Đã tìm thấy hồ sơ bệnh nhân ${p.fullName}. ${evalInfo?.message || ''}`
        );
      },
      error: (err) => {
        this.isSearching.set(false);
        this.lookupResult.set(null);
        const msg =
          err?.error?.message ||
          'Không tìm thấy hồ sơ hoặc không kết nối được máy chủ. Vui lòng thử lại.';
        this.errorMessage.set(msg);
        this.a11y.speak(msg);
      },
    });
  }

  protected resetSearch(): void {
    this.lookupResult.set(null);
    this.errorMessage.set('');
  }

  protected proceedQuickFollowUp(): void {
    const res = this.lookupResult();
    if (!res || !res.followUpEvaluation?.canFollowUp) return;
    this.state.setReturningPatient(
      res.patient,
      res.followUpAppointment,
      res.recentTickets,
      this.suggestedSpecialtyCode(),
      'TAI_KHAM',
      res.followUpEvaluation
    );
    this.router.navigateByUrl('/select-department');
  }

  protected proceedFreshExam(): void {
    const res = this.lookupResult();
    if (!res) return;
    this.state.setReturningPatient(
      res.patient,
      res.followUpAppointment,
      res.recentTickets,
      null,
      'KHAM_MOI',
      res.followUpEvaluation
    );
    this.router.navigateByUrl('/select-department');
  }

  protected formatDateKey(dateKey: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || '').trim());
    if (match) {
      return `${match[3]}/${match[2]}/${match[1]}`;
    }
    return dateKey;
  }

  protected viewOldTicket(ticket: Ticket): void {
    this.state.setIssuedTicket(ticket);
    this.router.navigate(['/ticket', ticket.ticketCode]);
  }

  protected formatShortDate(iso: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
  }

  protected goBack(): void {
    this.router.navigateByUrl('/');
  }
}
