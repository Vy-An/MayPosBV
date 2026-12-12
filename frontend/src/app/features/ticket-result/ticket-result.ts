import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BatchTicketFailure, Ticket } from '../../core/models/kiosk.models';
import { AccessibilityService } from '../../core/services/accessibility.service';
import { ApiService } from '../../core/services/api.service';
import { KioskStateService } from '../../core/services/kiosk-state.service';
import { PosShellComponent } from '../../shared/components/pos-shell/pos-shell';
import { TicketReceiptComponent } from '../../shared/components/ticket-receipt/ticket-receipt';

@Component({
  selector: 'app-ticket-result',
  standalone: true,
  imports: [PosShellComponent, TicketReceiptComponent],
  templateUrl: './ticket-result.html',
  styleUrl: './ticket-result.scss',
})
export class TicketResultComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly state = inject(KioskStateService);
  private readonly a11y = inject(AccessibilityService);

  protected readonly tickets = signal<Ticket[]>([]);
  protected readonly failedSpecialties = signal<BatchTicketFailure[]>([]);
  protected readonly ticket = computed(() => this.tickets()[0] || null);
  protected readonly isLoading = signal<boolean>(true);
  protected readonly errorMessage = signal<string>('');
  protected readonly countdown = signal<number>(30);

  private countdownTimer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    const code = this.route.snapshot.paramMap.get('ticketCode') || '';
    const cachedList = this.state.issuedTickets();

    if (cachedList.length > 0 && cachedList.some((t) => t.ticketCode === code)) {
      this.failedSpecialties.set(this.state.failedBatchSpecialties());
      this.setTicketsAndAnnounce(cachedList);
      return;
    }

    const cachedSingle = this.state.issuedTicket();
    if (cachedSingle && cachedSingle.ticketCode === code) {
      this.setTicketsAndAnnounce([cachedSingle]);
      return;
    }

    if (!code) {
      this.router.navigateByUrl('/');
      return;
    }

    this.api.getTicketByCode(code).subscribe({
      next: (res) => {
        this.state.setIssuedTicket(res.data, res.meta || null);
        this.setTicketsAndAnnounce([res.data]);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(
          err?.error?.message || 'Không tìm thấy phiếu khám. Vui lòng quay về trang chủ.'
        );
      },
    });
  }

  ngOnDestroy(): void {
    this.stopCountdown();
  }

  protected printTicket(): void {
    this.resetCountdown(60);
    window.print();
  }

  protected extendTime(): void {
    this.resetCountdown(60);
  }

  protected finishAndGoHome(): void {
    this.stopCountdown();
    this.a11y.stopSpeaking();
    this.state.resetSession();
    this.router.navigateByUrl('/');
  }

  private setTicketsAndAnnounce(list: Ticket[]): void {
    this.tickets.set(list);
    this.isLoading.set(false);

    if (list.length === 1) {
      const tk = list[0];
      if (tk.wasRerouted && tk.rerouteReason) {
        this.a11y.speak(
          `Đã cấp số thứ tự ${tk.queueNumber}. Lưu ý chuyển phòng: ${tk.rerouteReason}. Vui lòng bấm nút In phiếu khám.`
        );
      } else {
        this.a11y.speak(
          `Chúc mừng ${tk.patientSnapshot.fullName}. Số thứ tự của cô chú là số ${tk.queueNumber}, tại ${tk.roomSnapshot.name}, ${tk.roomSnapshot.location}. Vui lòng bấm nút In phiếu khám.`
        );
      }
      this.startCountdown(30);
    } else if (list.length > 1) {
      const summary = list
        .map((tk) => `khoa ${tk.specialtyName} số ${tk.queueNumber} tại ${tk.roomSnapshot.name}`)
        .join('; ');
      this.a11y.speak(
        `Chúc mừng ${list[0].patientSnapshot.fullName}. Hệ thống đã cấp ${list.length} phiếu khám riêng biệt: ${summary}. Vui lòng bấm nút In tất cả phiếu khám.`
      );
      this.startCountdown(45);
    }
  }

  private startCountdown(seconds: number): void {
    this.stopCountdown();
    this.countdown.set(seconds);
    this.countdownTimer = setInterval(() => {
      const next = this.countdown() - 1;
      if (next <= 0) {
        this.finishAndGoHome();
      } else {
        this.countdown.set(next);
      }
    }, 1000);
  }

  private resetCountdown(seconds: number): void {
    this.startCountdown(seconds);
  }

  private stopCountdown(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }
}
