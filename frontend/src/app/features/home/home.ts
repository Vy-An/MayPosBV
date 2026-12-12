import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AccessibilityService } from '../../core/services/accessibility.service';
import { KioskStateService } from '../../core/services/kiosk-state.service';
import { PosShellComponent } from '../../shared/components/pos-shell/pos-shell';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [PosShellComponent],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomeComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly state = inject(KioskStateService);
  protected readonly a11y = inject(AccessibilityService);

  ngOnInit(): void {
    this.state.resetSession();
  }

  protected speakGuide(): void {
    this.a11y.speak(
      'Xin chào cô chú và các bé đến Bệnh viện Chợ Rẫy. Nếu khám lần đầu, vui lòng bấm nút màu xanh lá Bệnh nhân mới. Nếu đã từng khám, bấm nút màu xanh dương Tái khám đã có mã.'
    );
  }

  protected goNewPatient(): void {
    this.a11y.speak('Bệnh nhân mới. Vui lòng điền họ tên, năm sinh và số điện thoại.');
    this.router.navigateByUrl('/new-patient');
  }

  protected goReturningPatient(): void {
    this.a11y.speak('Tái khám. Vui lòng nhập mã bệnh nhân, số điện thoại hoặc mã phiếu cũ.');
    this.router.navigateByUrl('/returning-patient');
  }
}
