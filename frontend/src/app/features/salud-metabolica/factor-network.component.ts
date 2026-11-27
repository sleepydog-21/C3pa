import { Component, OnInit, OnDestroy, output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-factor-network',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="explorer-frame-wrap">
      <iframe
        src="api/v1/sm/red/visor"
        title="Red de factores de la salud metabólica"
        class="explorer-iframe"
      ></iframe>
    </div>
  `,
  styles: [`
    .explorer-frame-wrap {
      width: 100%;
      height: calc(100vh - 122px);
      min-height: 620px;
      border: 1px solid var(--sm-line, #C9D5D6);
      border-radius: 10px;
      overflow: hidden;
      background: #F2F5F4;
    }

    .explorer-iframe {
      width: 100%;
      height: 100%;
      border: 0;
      display: block;
    }
  `]
})
export class FactorNetworkComponent implements OnInit, OnDestroy {
  navigateTab = output<string>();

  private messageHandler = (event: MessageEvent) => {
    if (event.data?.type === 'navigate-tab' && event.data?.tab) {
      this.navigateTab.emit(event.data.tab);
    }
  };

  ngOnInit(): void {
    window.addEventListener('message', this.messageHandler);
  }

  ngOnDestroy(): void {
    window.removeEventListener('message', this.messageHandler);
  }
}
