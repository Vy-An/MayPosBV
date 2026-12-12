import {
  Component,
  ElementRef,
  computed,
  effect,
  input,
  signal,
  viewChild,
} from '@angular/core';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import { Ticket } from '../../../core/models/kiosk.models';

@Component({
  selector: 'app-ticket-receipt',
  standalone: true,
  templateUrl: './ticket-receipt.html',
  styleUrl: './ticket-receipt.scss',
})
export class TicketReceiptComponent {
  readonly ticket = input.required<Ticket>();

  private readonly barcodeSvg = viewChild<ElementRef<SVGSVGElement>>('barcodeSvg');
  protected readonly qrDataUrl = signal<string>('');

  protected readonly formattedTimeLine = computed(() => {
    const dt = new Date(this.ticket().issuedAt);
    const parts = this.getVietnamParts(dt);
    return `${parts.hour}:${parts.minute}, ${Number(parts.day)} tháng ${Number(parts.month)} năm ${parts.year}`;
  });

  protected readonly formattedValidDate = computed(() => {
    const dt = new Date(this.ticket().issuedAt);
    const parts = this.getVietnamParts(dt);
    return `${parts.day}/${parts.month}/${parts.year}`;
  });

  protected readonly formattedFooterTimestamp = computed(() => {
    const dt = new Date(this.ticket().issuedAt);
    const parts = this.getVietnamParts(dt);
    return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}:${parts.second}`;
  });

  protected readonly formattedFee = computed(() => {
    const fee = this.ticket().feeAmount || 0;
    return `${new Intl.NumberFormat('vi-VN').format(fee)} đồng.`;
  });

  protected readonly isFollowUpTicket = computed(() => this.ticket().visitType === 'TAI_KHAM');

  protected readonly formattedFollowUpDate = computed(() => {
    const raw = this.ticket().followUpDate;
    if (!raw) return this.formattedValidDate();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
    if (match) {
      return `${match[3]}/${match[2]}/${match[1]}`;
    }
    return raw;
  });

  constructor() {
    effect(() => {
      const currentTicket = this.ticket();
      const svgEl = this.barcodeSvg()?.nativeElement;

      if (svgEl && currentTicket?.ticketCode) {
        try {
          JsBarcode(svgEl, currentTicket.ticketCode, {
            format: 'CODE128',
            displayValue: false,
            lineColor: '#111111',
            background: '#ffffff',
            width: 1.8,
            height: 46,
            margin: 0,
          });
        } catch {
          // Keep ticketCode readable beneath SVG if JsBarcode fails
        }
      }

      if (currentTicket?.ticketCode) {
        const qrPayload = [
          'BV_CHO_RAY',
          `PHIEU:${currentTicket.ticketCode}`,
          `BN:${currentTicket.patientSnapshot.patientCode}`,
          `PHONG:${currentTicket.roomSnapshot.roomCode}`,
          `STT:${currentTicket.queueNumber}`,
          `SOTIEN:${currentTicket.feeAmount}`,
        ].join('|');

        QRCode.toDataURL(qrPayload, {
          width: 160,
          margin: 1,
          color: { dark: '#111111', light: '#ffffff' },
        })
          .then((url) => this.qrDataUrl.set(url))
          .catch(() => this.qrDataUrl.set(''));
      }
    });
  }

  private getVietnamParts(date: Date): {
    year: string;
    month: string;
    day: string;
    hour: string;
    minute: string;
    second: string;
  } {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const out = { year: '', month: '', day: '', hour: '', minute: '', second: '' };
    for (const p of formatter.formatToParts(date)) {
      if (p.type in out) {
        out[p.type as keyof typeof out] = p.value;
      }
    }
    return out;
  }
}
