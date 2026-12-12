import { Component, OnDestroy, OnInit, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AccessibilityService } from '../../../core/services/accessibility.service';
import { KioskStateService } from '../../../core/services/kiosk-state.service';

@Component({
  selector: 'app-pos-shell',
  standalone: true,
  templateUrl: './pos-shell.html',
  styleUrl: './pos-shell.scss',
})
export class PosShellComponent implements OnInit, OnDestroy {
  readonly currentStep = input<number>(0); // 0 = Home (no stepper), 1..3 = steps
  readonly showHomeButton = input<boolean>(false);

  protected readonly a11y = inject(AccessibilityService);
  private readonly router = inject(Router);
  private readonly state = inject(KioskStateService);

  protected readonly clockText = signal<string>(this.formatNow());
  private clockTimer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    this.clockTimer = setInterval(() => {
      this.clockText.set(this.formatNow());
    }, 1000);
  }

  ngOnDestroy(): void {
    if (this.clockTimer) {
      clearInterval(this.clockTimer);
    }
  }

  protected goHome(): void {
    this.a11y.stopSpeaking();
    this.state.resetSession();
    this.router.navigateByUrl('/');
  }

  private formatNow(): string {
    const now = new Date();
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour12: false,
    }).format(now);
  }
}
