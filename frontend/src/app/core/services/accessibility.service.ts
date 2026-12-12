import { Injectable, effect, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class AccessibilityService {
  readonly largeText = signal<boolean>(false);
  readonly voiceEnabled = signal<boolean>(true);
  readonly isSpeaking = signal<boolean>(false);

  constructor() {
    effect(() => {
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('a11y-large', this.largeText());
      }
    });
  }

  toggleLargeText(): void {
    this.largeText.update((v) => !v);
    this.speak(
      this.largeText() ? 'Đã bật chế độ chữ siêu lớn.' : 'Đã chuyển về cỡ chữ tiêu chuẩn.'
    );
  }

  toggleVoice(): void {
    const next = !this.voiceEnabled();
    this.voiceEnabled.set(next);
    if (!next) {
      this.stopSpeaking();
    } else {
      this.speak('Đã bật hướng dẫn bằng giọng nói.');
    }
  }

  speak(text: string): void {
    if (!this.voiceEnabled() || !text?.trim()) {
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'vi-VN';
      utterance.rate = 0.92;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith('vi'));
      if (viVoice) {
        utterance.voice = viVoice;
      }

      utterance.onstart = () => this.isSpeaking.set(true);
      utterance.onend = () => this.isSpeaking.set(false);
      utterance.onerror = () => this.isSpeaking.set(false);

      window.speechSynthesis.speak(utterance);
    } catch {
      this.isSpeaking.set(false);
    }
  }

  stopSpeaking(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.isSpeaking.set(false);
  }
}
