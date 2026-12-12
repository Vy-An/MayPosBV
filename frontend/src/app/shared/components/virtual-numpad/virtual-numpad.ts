import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-virtual-numpad',
  standalone: true,
  templateUrl: './virtual-numpad.html',
  styleUrl: './virtual-numpad.scss',
})
export class VirtualNumpadComponent {
  readonly showPrefixes = input<boolean>(true);

  readonly keyPress = output<string>();
  readonly backspace = output<void>();
  readonly clear = output<void>();

  protected readonly prefixes = ['CR', '09', '08', '26'];
  protected readonly digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
}
