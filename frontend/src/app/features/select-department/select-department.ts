import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  ExamType,
  SpecialtyAvailability,
} from '../../core/models/kiosk.models';
import { AccessibilityService } from '../../core/services/accessibility.service';
import { ApiService } from '../../core/services/api.service';
import { KioskStateService } from '../../core/services/kiosk-state.service';
import { PosShellComponent } from '../../shared/components/pos-shell/pos-shell';

@Component({
  selector: 'app-select-department',
  standalone: true,
  imports: [PosShellComponent],
  templateUrl: './select-department.html',
  styleUrl: './select-department.scss',
})
export class SelectDepartmentComponent implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly state = inject(KioskStateService);
  private readonly router = inject(Router);
  private readonly a11y = inject(AccessibilityService);

  protected readonly specialties = signal<SpecialtyAvailability[]>([]);
  protected readonly isLoading = signal<boolean>(true);
  protected readonly isIssuing = signal<boolean>(false);
  protected readonly errorMessage = signal<string>('');
  protected readonly selectedExamType = signal<ExamType>(this.state.selectedExamType());
  protected readonly selectedCodes = signal<string[]>(
    this.state.preselectedSpecialtyCode() ? [this.state.preselectedSpecialtyCode()!] : []
  );

  protected readonly selectedSpecialties = computed(() => {
    const codes = this.selectedCodes();
    const specMap = new Map(this.specialties().map((s) => [s.code, s]));
    return codes
      .map((code) => specMap.get(code))
      .filter((s): s is SpecialtyAvailability => Boolean(s));
  });

  protected readonly totalEstimatedFee = computed(() => {
    const examType = this.selectedExamType();
    return this.selectedSpecialties().reduce(
      (sum, spec) => sum + (examType === 'BHYT (CHƯA DUYỆT)' ? spec.bhytFee : spec.serviceFee),
      0
    );
  });

  ngOnInit(): void {
    if (!this.state.patient()) {
      this.router.navigateByUrl('/');
      return;
    }
    this.loadSpecialties();
  }

  protected loadSpecialties(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.api.getSpecialties().subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.specialties.set(res.data.specialties);

        // Keep only selected specialties that still exist and are not completely full
        const availableSet = new Set(
          res.data.specialties.filter((s) => s.routingStatus !== 'full').map((s) => s.code)
        );
        this.selectedCodes.update((codes) => codes.filter((c) => availableSet.has(c)));
      },
      error: (err) => {
        this.isLoading.set(false);
        const msg =
          err?.error?.message ||
          'Không thể tải danh sách chuyên khoa. Vui lòng kiểm tra kết nối Backend.';
        this.errorMessage.set(msg);
      },
    });
  }

  protected chooseExamType(type: ExamType): void {
    this.selectedExamType.set(type);
    this.state.selectedExamType.set(type);
  }

  protected isSelected(code: string): boolean {
    return this.selectedCodes().includes(code);
  }

  protected getSelectionOrder(code: string): number {
    return this.selectedCodes().indexOf(code) + 1;
  }

  protected toggleSpecialty(spec: SpecialtyAvailability): void {
    if (spec.routingStatus === 'full') return;
    this.errorMessage.set('');

    const current = this.selectedCodes();
    if (current.includes(spec.code)) {
      this.selectedCodes.set(current.filter((c) => c !== spec.code));
      this.a11y.speak(`Đã bỏ chọn khoa ${spec.name}.`);
      return;
    }

    this.selectedCodes.set([...current, spec.code]);

    if (spec.routingStatus === 'reroute_same_specialty' && spec.nextAssignedRoom) {
      this.a11y.speak(
        `Đã chọn khoa ${spec.name}. Phòng chính đã đầy, hệ thống sẽ tự động chuyển sang ${spec.nextAssignedRoom.name}.`
      );
    } else if (spec.routingStatus === 'reroute_fallback' && spec.nextAssignedRoom) {
      this.a11y.speak(
        `Đã chọn khoa ${spec.name}. Các phòng khoa đã đầy, hệ thống sẽ chuyển sang ${spec.nextAssignedRoom.name}.`
      );
    } else {
      const count = current.length + 1;
      this.a11y.speak(
        `Đã chọn khoa ${spec.name}. Hiện đã chọn ${count} khoa, mỗi khoa sẽ cấp 1 phiếu khám riêng.`
      );
    }
  }

  protected clearSelections(): void {
    this.selectedCodes.set([]);
    this.errorMessage.set('');
  }

  protected issueTickets(): void {
    const patient = this.state.patient();
    const chosenList = this.selectedSpecialties();
    if (!patient || chosenList.length === 0) {
      const msg = 'Cô/chú vui lòng chạm chọn ít nhất một chuyên khoa khám trước khi lấy số.';
      this.errorMessage.set(msg);
      this.a11y.speak(msg);
      return;
    }

    if (this.isIssuing()) return;
    this.isIssuing.set(true);
    this.errorMessage.set('');

    if (chosenList.length === 1) {
      const followUpSpec = this.state.followUpAppointment()?.specialtyCode;
      const effectiveVisitType =
        this.state.selectedVisitType() === 'TAI_KHAM' &&
        (!followUpSpec || followUpSpec === chosenList[0].code)
          ? 'TAI_KHAM'
          : 'KHAM_MOI';

      this.api
        .issueTicket({
          patientId: patient._id,
          specialtyCode: chosenList[0].code,
          examType: this.selectedExamType(),
          visitType: effectiveVisitType,
        })
        .subscribe({
          next: (res) => {
            this.isIssuing.set(false);
            this.state.setIssuedTicket(res.data, res.meta || null);
            this.router.navigate(['/ticket', res.data.ticketCode]);
          },
          error: (err) => {
            this.isIssuing.set(false);
            const msg =
              err?.error?.message || 'Không thể cấp số thứ tự lúc này. Vui lòng thử lại.';
            this.errorMessage.set(msg);
            this.a11y.speak(msg);
            this.loadSpecialties();
          },
        });
      return;
    }

    this.api
      .issueTicketsBatch({
        patientId: patient._id,
        specialtyCodes: chosenList.map((s) => s.code),
        examType: this.selectedExamType(),
        visitType: this.state.selectedVisitType(),
      })
      .subscribe({
        next: (res) => {
          this.isIssuing.set(false);
          const tickets = res.data.tickets || [];
          const failed = res.data.failed || [];
          if (tickets.length === 0) {
            const msg = 'Không thể cấp phiếu khám cho các chuyên khoa đã chọn.';
            this.errorMessage.set(msg);
            this.a11y.speak(msg);
            this.loadSpecialties();
            return;
          }
          this.state.setIssuedTickets(tickets, failed);
          this.router.navigate(['/ticket', tickets[0].ticketCode]);
        },
        error: (err) => {
          this.isIssuing.set(false);
          const msg =
            err?.error?.message || 'Không thể cấp số thứ tự lúc này. Vui lòng thử lại.';
          this.errorMessage.set(msg);
          this.a11y.speak(msg);
          this.loadSpecialties();
        },
      });
  }

  protected formatVnd(amount: number): string {
    return `${new Intl.NumberFormat('vi-VN').format(amount)} đ`;
  }

  protected getIconEmoji(icon: string): string {
    const map: Record<string, string> = {
      urology: '🫘',
      stethoscope: '🩺',
      pediatrics: '👶',
      heart: '❤️',
      ent: '👂',
      bone: '🦴',
    };
    return map[icon] || '🏥';
  }

  protected formatFee(spec: SpecialtyAvailability): string {
    const fee =
      this.selectedExamType() === 'BHYT (CHƯA DUYỆT)' ? spec.bhytFee : spec.serviceFee;
    return `${new Intl.NumberFormat('vi-VN').format(fee)} đ`;
  }

  protected goBack(): void {
    this.router.navigateByUrl('/');
  }
}
