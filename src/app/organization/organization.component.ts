import { Component, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HomeAboutService } from '../servicesFiles/homeabout.service';
import { AuthService } from '../servicesFiles/auth.service';
import { LoadingService } from '../servicesFiles/loading.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-organization',
  standalone: false,
  templateUrl: './organization.component.html',
  styleUrl: './organization.component.scss'
})
export class OrganizationComponent implements OnInit {
  isLoading: boolean = false;
  private loadingSubscription!: Subscription;
  userId!: number;

  aboutDescription: string = '';
  achievements: any[] = [];

  servicesDescription: string = '';
  services: any[] = [];

  industriesDescription: string = '';
  industries: any[] = [];

  clientsDescription: string = '';
  clients: any[] = [];

  orgData: any = {};

  ofc_logo: string = '';
  styleName: string = '';
  backgroundStyle: string = '';
  private isBrowser: boolean = false;

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private homeAboutService: HomeAboutService,
    private loadingService: LoadingService,
    private authService: AuthService
  ) { }

  ngOnInit(): void {

    // Auto loading spinner
    this.loadingSubscription = this.loadingService.loading$.subscribe(isLoading => {
      this.isLoading = isLoading;
    });

    // Browser check
    if (isPlatformBrowser(this.platformId)) {
      const userData = localStorage.getItem('userData');
      if (userData) {
        const user = JSON.parse(userData);

        this.styleName = user.admin_user.company_word;

        this.backgroundStyle =
          this.styleName === 'ar'
            ? 'url("/assets/images/fuoday/bg/welbg-areg.png")'
            : 'url("/assets/images/fuoday/bg/welbg.png")';
      }
    }

    // Load all content
    const user = this.authService.getUserData();
    if (user) {
      this.userId = user.id;
      this.ofc_logo = user.admin_user.brand_logo;
      console.log("Ofc_Logo : ", this.ofc_logo)

      // === 1) ABOUT ===
      this.homeAboutService.homeAction({
        action: 'get_about',
        id: this.userId
      }).subscribe((res) => {
        if (res.status === 'Success') {
          this.aboutDescription = res.data.description;
          this.achievements = res.data.about;
        }
      });

      // === 2) SERVICES ===
      this.homeAboutService.homeAction({
        action: 'get_services',
        id: this.userId
      }).subscribe((res) => {
        if (res.status === 'Success') {
          this.servicesDescription = res.data.description;
          this.services = res.data.services;
        }
      });

      // === 3) INDUSTRIES ===
      this.homeAboutService.homeAction({
        action: 'get_industries',
        id: this.userId
      }).subscribe((res) => {
        if (res.status === 'Success') {
          this.industriesDescription = res.data.description;
          this.industries = res.data.industries;
        }
      });

      // === 4) CLIENTS ===
      this.homeAboutService.homeAction({
        action: 'get_clients',
        id: this.userId
      }).subscribe((res) => {
        if (res.status === 'Success') {
          this.clientsDescription = res.data.description;
          this.clients = res.data.clients;
        }
      });

      // === 5) TEAM CHART ===
      this.homeAboutService.homeAction({
        action: 'get_team_description',
        id: this.userId
      }).subscribe((res) => {
        if (res.status === 'Success') {
          this.orgData = res.data || {};
        }
      });

    }
  }

  toggleNode(node: any) {
    if (node.children && node.children.length) {
      node.collapsed = !node.collapsed;
    }
  }

  getInitial(name: string): string {
    if (!name) return '';
    return name.charAt(0).toUpperCase();
  }

  getAvatarColor(name: string): string {
    if (!name) return '#ccc';
    const colors = [
      '#F44336', '#E91E63', '#9C27B0', '#673AB7', '#3F51B5',
      '#2196F3', '#03A9F4', '#00BCD4', '#009688', '#4CAF50',
      '#8BC34A', '#CDDC39', '#FFC107', '#FF9800', '#FF5722'
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash % colors.length);
    return colors[index];
  }
}
