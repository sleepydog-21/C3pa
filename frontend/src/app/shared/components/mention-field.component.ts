import { Component, ElementRef, OnInit, ViewChild, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DirectoryService, MentionOption } from '../../core/services/directory.service';

@Component({
  selector: 'app-mention-field',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="mention-field-wrap">
      @if (multiline()) {
        <textarea
          #fieldEl
          class="mention-control mention-textarea"
          [rows]="rows()"
          [value]="value()"
          [placeholder]="placeholder()"
          (input)="onInput($event)"
          (keydown)="onKeyDown($event)"
          (click)="checkMentionTrigger()"
          (blur)="onBlur()"
        ></textarea>
      } @else {
        <input
          #fieldEl
          type="text"
          class="mention-control mention-input"
          [value]="value()"
          [placeholder]="placeholder()"
          (input)="onInput($event)"
          (keydown)="onKeyDown($event)"
          (click)="checkMentionTrigger()"
          (blur)="onBlur()"
        />
      }

      @if (menuOpen() && suggestions().length > 0) {
        <div class="mention-dropdown" role="listbox" aria-label="Sugerencias de mención">
          <div class="mention-dropdown-header">
            Etiquetar persona o grupo LNCC
          </div>
          @for (opt of suggestions(); track opt.id; let i = $index) {
            <button
              type="button"
              class="mention-option"
              [class.selected]="i === selectedIndex()"
              (mousedown)="$event.preventDefault(); selectOption(opt)"
              (mouseenter)="selectedIndex.set(i)"
            >
              <span class="opt-badge" [class.badge-group]="opt.type === 'group'" [class.badge-project]="opt.in_project && opt.type === 'person'">
                {{ opt.type === 'group' ? 'Grupo' : (opt.in_project ? 'Proyecto' : 'Persona') }}
              </span>
              <span class="opt-main">
                <strong>{{ opt.label }}</strong>
                <small>{{ opt.sub }}</small>
              </span>
            </button>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      flex: 1;
      min-width: 0;
    }
    .mention-field-wrap {
      position: relative;
      width: 100%;
    }
    .mention-control {
      width: 100%;
      box-sizing: border-box;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 6px;
      background: #ffffff;
      color: var(--sm-ink, #17262E);
      font-family: inherit;
      font-size: 0.88rem;
      line-height: 1.45;
      padding: 8px 11px;
    }
    .mention-textarea {
      resize: vertical;
      min-height: 70px;
    }
    .mention-control:focus {
      outline: none;
      border-color: var(--sm-teal, #0E5A6B);
      box-shadow: 0 0 0 3px rgba(14, 90, 107, 0.12);
    }
    .mention-dropdown {
      position: absolute;
      left: 0;
      right: 0;
      top: calc(100% + 4px);
      background: #ffffff;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-top: 2px solid var(--sm-teal, #0E5A6B);
      border-radius: 8px;
      box-shadow: 0 12px 28px rgba(23, 38, 46, 0.16);
      z-index: 400;
      max-height: 270px;
      overflow-y: auto;
      padding: 4px;
    }
    .mention-dropdown-header {
      font-size: 0.72rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--sm-muted, #55666D);
      padding: 5px 8px 4px;
      border-bottom: 1px solid #EEF3F3;
      margin-bottom: 3px;
    }
    .mention-option {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 7px 8px;
      border: none;
      border-radius: 6px;
      background: transparent;
      text-align: left;
      cursor: pointer;
      font-family: inherit;
    }
    .mention-option:hover,
    .mention-option.selected {
      background: var(--sm-teal-soft, #DCEAEC);
    }
    .opt-badge {
      flex-shrink: 0;
      font-size: 0.69rem;
      font-weight: 700;
      text-transform: uppercase;
      padding: 2px 6px;
      border-radius: 999px;
      background: #E8F2F4;
      color: var(--sm-teal-deep, #0A4756);
    }
    .opt-badge.badge-group {
      background: var(--sm-amber-soft, #F7EBC8);
      color: #7A5804;
    }
    .opt-badge.badge-project {
      background: var(--sm-teal, #0E5A6B);
      color: #ffffff;
    }
    .opt-main {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .opt-main strong {
      font-size: 0.84rem;
      color: var(--sm-ink, #17262E);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .opt-main small {
      font-size: 0.74rem;
      color: var(--sm-muted, #55666D);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  `]
})
export class MentionFieldComponent implements OnInit {
  private directoryService = inject(DirectoryService);

  value = input<string>('');
  multiline = input<boolean>(false);
  rows = input<number>(3);
  placeholder = input<string>('');
  submitOnEnter = input<boolean>(false);

  valueChange = output<string>();
  submitted = output<void>();

  @ViewChild('fieldEl') fieldEl?: ElementRef<HTMLInputElement | HTMLTextAreaElement>;

  menuOpen = signal<boolean>(false);
  suggestions = signal<MentionOption[]>([]);
  selectedIndex = signal<number>(0);

  private activeStart = -1;
  private activeEnd = -1;

  ngOnInit(): void {
    this.directoryService.ensureLoaded();
  }

  onInput(event: Event): void {
    const el = event.target as HTMLInputElement | HTMLTextAreaElement;
    this.valueChange.emit(el.value);
    this.updateTrigger(el.value, el.selectionStart ?? el.value.length);
  }

  checkMentionTrigger(): void {
    const el = this.fieldEl?.nativeElement;
    if (!el) return;
    this.updateTrigger(el.value, el.selectionStart ?? el.value.length);
  }

  private updateTrigger(text: string, cursorPos: number): void {
    const before = text.slice(0, cursorPos);
    const match = /(?:^|\s)@([^\s@]{0,40})$/.exec(before);
    if (!match) {
      this.closeMenu();
      return;
    }

    const query = match[1];
    const atIndex = before.lastIndexOf('@');
    this.activeStart = atIndex;
    this.activeEnd = cursorPos;

    const results = this.directoryService.filterMentions(query, 8);
    this.suggestions.set(results);
    this.selectedIndex.set(0);
    this.menuOpen.set(results.length > 0);
  }

  onKeyDown(event: KeyboardEvent): void {
    if (this.menuOpen() && this.suggestions().length > 0) {
      const len = this.suggestions().length;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.selectedIndex.set((this.selectedIndex() + 1) % len);
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        this.selectedIndex.set((this.selectedIndex() - 1 + len) % len);
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        const chosen = this.suggestions()[this.selectedIndex()];
        if (chosen) {
          this.selectOption(chosen);
        }
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        this.closeMenu();
        return;
      }
    }

    if (event.key === 'Enter' && this.submitOnEnter() && !this.multiline()) {
      event.preventDefault();
      this.submitted.emit();
    }
  }

  selectOption(opt: MentionOption): void {
    const el = this.fieldEl?.nativeElement;
    const current = el ? el.value : this.value();
    const start = this.activeStart >= 0 ? this.activeStart : current.length;
    const end = this.activeEnd >= start ? this.activeEnd : current.length;

    const inserted = `${opt.insert_text} `;
    const nextValue = current.slice(0, start) + inserted + current.slice(end);
    this.valueChange.emit(nextValue);
    this.closeMenu();

    if (el) {
      el.value = nextValue;
      const newCursor = start + inserted.length;
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(newCursor, newCursor);
      });
    }
  }

  onBlur(): void {
    setTimeout(() => this.closeMenu(), 120);
  }

  private closeMenu(): void {
    this.menuOpen.set(false);
    this.suggestions.set([]);
    this.activeStart = -1;
    this.activeEnd = -1;
  }
}
