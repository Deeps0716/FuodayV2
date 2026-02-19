import { Component, ElementRef, ViewChild, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';
import { AuthService } from '../servicesFiles/auth.service';
import { ChatbotService } from '../servicesFiles/chatbot.service';
import { WebuserService } from '../servicesFiles/webuser.service';
import { trigger, transition, style, animate, query, group } from '@angular/animations';
import { RouterOutlet } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { NotificationService } from '../servicesFiles/notification.service';


@Component({
  selector: 'app-dualnav',
  standalone: false,
  templateUrl: './dualnav.component.html',
  styleUrl: './dualnav.component.scss',
  animations: [
    trigger('routeAnimations', [
      transition('* <=> *', [
        style({ position: 'relative' }),
        query(':enter, :leave', [
          style({
            position: 'absolute',
            width: '100%',
            top: 0,
            left: 0,
          })
        ], { optional: true }),

        query(':enter', [
          style({ transform: 'translateY(-100%)', opacity: 0 })
        ], { optional: true }),

        group([
          query(':leave', [
            animate('800ms ease-in-out', style({ opacity: 0 }))
          ], { optional: true }),
          query(':enter', [
            animate('1000ms ease-in-out', style({ transform: 'translateY(0)', opacity: 1 }))
          ], { optional: true })
        ])
      ])
    ])
  ]
})
export class DualnavComponent implements OnInit {


  prepareRoute(outlet: RouterOutlet) {
    return outlet?.activatedRouteData?.['animation'];
  }
  @ViewChild('chatContainer') chatContainer!: ElementRef;

  userId!: number;
  user_id!: number;
  admin_user_id!: number;
  organizationBrand: string = '';
  organizationLogo: string = '';
  empID: string = '';
  userName!: string;
  department: string = '';
  userMail!: string;
  userRole: string = '';
  designation: string = '';
  profilePhoto: string = '';
  access: string = '';
  auditEnabled: boolean = false;
  isProfilePopupOpen: boolean = false;
  isPopupOpen: boolean = false;
  inChatMode: boolean = false;
  message: string = '';
  chatHistory: { type: 'user' | 'bot'; text: string }[] = [];
  chatLogo: string = '';
  styleName: string = '';
  // --- Notifications ---
  unreadCount: number = 0;
  notifications: any[] = [];
  isNotificationOpen: boolean = false;

  isMobileNavOpen: boolean = false;
  activeDropdown: string | null = null;


  constructor(
    public router: Router,
    private authService: AuthService,
    private notificationService: NotificationService,
    @Inject(PLATFORM_ID) private platformId: Object,
    private chatbotService: ChatbotService,
    private webuserService: WebuserService,
    private toastr: ToastrService
  ) { }

  togglePopup(): void {
    this.isPopupOpen = !this.isPopupOpen;
    if (!this.isPopupOpen) {
      this.inChatMode = false;
      this.chatHistory = [];
    }
  }

  startChat(): void {
    this.inChatMode = true;
  }

  backToWelcome(): void {
    this.inChatMode = false;
  }

  sendMessage(msg?: string): void {
    const finalMsg = msg || this.message.trim();
    if (finalMsg) {
      this.chatHistory.push({ type: 'user', text: finalMsg });
      this.scrollToBottom();

      const typingIndex = this.chatHistory.push({ type: 'bot', text: 'typing...' }) - 1;
      this.scrollToBottom();

      const payload = {
        user_id: String(this.userId),
        admin_user_id: String(this.admin_user_id),
        message: finalMsg,
        chatHistory: this.chatHistory.map(chat => ({
          role: chat.type,
          message: chat.text
        }))
      };

      this.chatbotService.sendChatPayload(payload).subscribe({
        next: (res) => {
          const botReply = res?.response || "Thanks for your message!";
          this.chatHistory[typingIndex] = { type: 'bot', text: botReply };
          this.scrollToBottom();
        },
        error: (err) => {
          console.error('Chat API error:', err);
          this.chatHistory[typingIndex] = { type: 'bot', text: "Something went wrong. Please try again." };
          this.scrollToBottom();
        }
      });

      this.message = '';
    }
  }

  scrollToBottom(): void {
    setTimeout(() => {
      try {
        this.chatContainer.nativeElement.scrollTop = this.chatContainer.nativeElement.scrollHeight;
      } catch (err) {
        console.error('Scroll error:', err);
      }
    }, 100);
  }


  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      const userData = localStorage.getItem('userData');
      if (userData) {
        const user = JSON.parse(userData);
        this.userId = user.id;
        this.admin_user_id = user.admin_user_id;
        this.userName = user.name;
        this.userMail = user.email;
        this.organizationBrand = user.admin_user.brand_logo;
        this.organizationLogo = user.admin_user.logo;
        this.access = user.employee_details.access;
        this.empID = user.emp_id;
        this.profilePhoto = user.employee_details.profile_photo;
        this.designation = user.employee_details.designation;
        this.userRole = user.role;
        this.chatLogo = user.admin_user.chat_logo;
        this.styleName = user.admin_user.company_word;
        const styleClass = this.styleName.replace(/\s+/g, '-').toLowerCase();
        const body = document.body;
        body.classList.add('light-theme');
        body.classList.add(styleClass);

        this.fetchAuditStatus();
      }

      const savedTheme = localStorage.getItem('theme');
      if (savedTheme) {
        document.body.classList.remove('light-theme', 'dark-theme');
        document.body.classList.add(`${savedTheme}-theme`);
      }
    }
    // Notification Init
    if (this.userId) {
      this.notificationService.getUnreadCount().subscribe();
      this.notificationService.unreadCount$.subscribe(count => this.unreadCount = count);
      this.notificationService.notifications$.subscribe(data => this.notifications = data.slice(0, 5)); // Top 5
      this.notificationService.listen(this.userId);
      this.notificationService.notifications$.pipe().subscribe();
    }
  }

  setTheme(theme: 'light' | 'dark') {
    const body = document.body;
    body.classList.remove('light-theme', 'dark-theme');
    body.classList.add(`${theme}-theme`);
    localStorage.setItem('theme', theme);
  }

  @ViewChild('popupRef') popupRef!: ElementRef;
  @ViewChild('notificationRef') notificationRef!: ElementRef;

  // navigateTo(route: string) {
  //   this.router.navigate([route]);
  // }
  //4. UPDATE: navigateTo Method
  navigateTo(route: string) {
    this.router.navigate([route]);
    this.closeMobileNav(); // Ensure mobile menu closes on navigation
  }

  // Logout

  onSignOut() {
    this.authService.logout().subscribe({
      next: () => {
        this.clearSession();
        this.router.navigate(['/login']).then(() => {
          window.location.reload();
        });
      },
      error: (err) => {
        console.error('Logout failed', err);
        this.clearSession();
        this.router.navigate(['/login']).then(() => {
          window.location.reload();
        });
      }
    });
  }

  clearSession() {
    localStorage.clear();
    sessionStorage.clear();
  }

  //  Login Popup



  toggleProfilePopup(event: MouseEvent) {
    event.stopPropagation(); // prevent closing when clicking inside
    this.isProfilePopupOpen = !this.isProfilePopupOpen;
  }

  handleOutsideClick(event: MouseEvent) {
    if (this.isProfilePopupOpen && this.popupRef && !this.popupRef.nativeElement.contains(event.target)) {
      this.isProfilePopupOpen = false;
    }

    // Close Notification Popup if clicked outside
    if (this.isNotificationOpen && this.notificationRef && !this.notificationRef.nativeElement.contains(event.target)) {
      this.isNotificationOpen = false;
    }
  }


  // --- Notification Methods ---
  toggleNotification() {
    this.isNotificationOpen = !this.isNotificationOpen;
    if (this.isNotificationOpen) {
      this.notificationService.getNotifications(this.userId).subscribe();
    }
  }

  markAsRead(id: number) {
    this.notificationService.markAsRead(id).subscribe();
  }

  deleteNotification(event: MouseEvent, id: number) {
    event.stopPropagation();
    this.notificationService.deleteNotification(id).subscribe({
      next: () => {
        this.toastr.success('Notification deleted');
      },
      error: (err) => {
        console.error('Error deleting notification', err);
        this.toastr.error('Failed to delete notification');
      }
    });
  }

  clearAllNotifications(event?: MouseEvent) {
    if (event) event.stopPropagation();
    this.notificationService.clearNotifications().subscribe({
      next: () => {
        this.toastr.success('All notifications cleared');
      },
      error: () => {
        this.toastr.error('Failed to clear notifications');
      }
    });
  }

  toggleMobileNav() {
    this.isMobileNavOpen = !this.isMobileNavOpen;
  }
  closeMobileNav() {
    this.isMobileNavOpen = false;
    this.activeDropdown = null;
  }

  toggleDropdown(section: string) {
    if (this.isMobileNavOpen) {
      if (this.activeDropdown === section) {
        this.activeDropdown = null;
      } else {
        this.activeDropdown = section;
      }
    }
  }
  // 3. ADD: Handle Navigation Click (Critical for Mobile Dropdowns)
  handleNavClick(route: string, section: string) {
    // Check if screen is mobile/tablet (less than 992px)
    if (window.innerWidth < 992) {
      this.toggleDropdown(section); // Just toggle sub-menu
      // Do not navigate immediately on mobile if it has a dropdown
    } else {
      this.navigateTo(route); // Desktop behavior
    }
  }

  fetchAuditStatus() {
    this.webuserService.getWebUserById(this.userId).subscribe({
      next: (res) => {
        if (res.status === 'Success') {
          this.auditEnabled = res.data.audit_enabled;
        }
      },
      error: (err) => console.error('Error fetching audit status:', err)
    });
  }

}
