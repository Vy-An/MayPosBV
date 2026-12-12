import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Gender } from '../../core/models/kiosk.models';
import { AccessibilityService } from '../../core/services/accessibility.service';
import { ApiService } from '../../core/services/api.service';
import { KioskStateService } from '../../core/services/kiosk-state.service';
import { PosShellComponent } from '../../shared/components/pos-shell/pos-shell';

@Component({
  selector: 'app-new-patient',
  standalone: true,
  imports: [ReactiveFormsModule, PosShellComponent],
  templateUrl: './new-patient.html',
  styleUrl: './new-patient.scss',
})
export class NewPatientComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApiService);
  private readonly state = inject(KioskStateService);
  private readonly router = inject(Router);
  private readonly a11y = inject(AccessibilityService);

  protected readonly currentYear = new Date().getFullYear();
  protected readonly quickYears = [1950, 1960, 1970, 1985, 2015, 2020];

  protected readonly isSubmitting = signal<boolean>(false);
  protected readonly errorMessage = signal<string>('');
  protected readonly birthYearValue = signal<number>(1965);
  protected readonly selectedGender = signal<Gender>('Nam');

  protected readonly estimatedAge = computed(() => {
    const age = this.currentYear - this.birthYearValue();
    return age >= 0 && age <= 130 ? age : null;
  });

  protected readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    birthYear: [1965, [Validators.required, Validators.min(1900), Validators.max(this.currentYear)]],
    gender: ['Nam' as Gender, [Validators.required]],
    phone: ['', [Validators.required, Validators.pattern(/^[0-9\s]{9,13}$/)]],
    bhytNumber: [''],
  });

  protected setGender(gender: Gender): void {
    this.selectedGender.set(gender);
    this.form.controls.gender.setValue(gender);
  }

  protected adjustBirthYear(delta: number): void {
    const next = Math.min(this.currentYear, Math.max(1900, this.birthYearValue() + delta));
    this.setBirthYear(next);
  }

  protected setBirthYear(year: number): void {
    this.birthYearValue.set(year);
    this.form.controls.birthYear.setValue(year);
  }

  protected onBirthYearInput(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    if (!Number.isNaN(val)) {
      this.birthYearValue.set(val);
    }
  }

  protected goBack(): void {
    this.router.navigateByUrl('/');
  }

  protected submit(): void {
    this.errorMessage.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const msg = 'Cô/chú vui lòng nhập đầy đủ Họ tên, Năm sinh hợp lệ và Số điện thoại (9–11 số).';
      this.errorMessage.set(msg);
      this.a11y.speak(msg);
      return;
    }

    if (this.isSubmitting()) return;
    this.isSubmitting.set(true);

    const raw = this.form.getRawValue();
    this.api
      .createPatient({
        fullName: raw.fullName.trim(),
        birthYear: Number(raw.birthYear),
        gender: raw.gender,
        phone: raw.phone.replace(/\s+/g, ''),
        bhytNumber: raw.bhytNumber.trim(),
      })
      .subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          this.state.setNewPatient(res.data);
          this.a11y.speak(
            `Đăng ký thành công cho bệnh nhân ${res.data.fullName}. Mời chọn loại hình khám và chuyên khoa.`
          );
          this.router.navigateByUrl('/select-department');
        },
        error: (err) => {
          this.isSubmitting.set(false);
          const msg =
            err?.error?.message ||
            'Không thể kết nối máy chủ. Vui lòng kiểm tra Backend API và thử lại.';
          this.errorMessage.set(msg);
          this.a11y.speak(msg);
        },
      });
  }
}
