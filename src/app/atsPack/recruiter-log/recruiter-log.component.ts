import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-recruiter-log',
  standalone: false,
  templateUrl: './recruiter-log.component.html',
  styleUrl: './recruiter-log.component.scss',
})
export class RecruiterLogComponent implements OnInit {
  isBrowser: boolean | undefined;
  activeTab: string = 'total-calls';
  activeStatCard: string = 'total-calls'; // Default active stat card

  constructor(@Inject(PLATFORM_ID) private platformId: Object) { }

  ngOnInit(): void {
    this.isBrowser = isPlatformBrowser(this.platformId);
    if (!this.isBrowser) return;
  }

  setActiveTab(tab: string): void {
    this.activeTab = tab;
  }

  selectStatCard(cardId: string): void {
    this.activeStatCard = cardId;
  }
}
